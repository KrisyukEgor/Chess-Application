import type { CountryDto, GameCategory, ProfileStatsDto } from '@chess/shared';
import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';

import {
  IProfileRepository,
  ProfileUser,
  ProfileUserChanges,
} from '@/profile/domain';
import { PrismaService } from '@/shared/infrastructure';

type UserRow = {
  id: string;
  username: string;
  role: string;
  blockedReason: string | null;
  countryCode: string | null;
};

type CountryRow = {
  code: string;
  nameRu: string;
  nameEn: string;
};

type GameRow = {
  winner: string | null;
  whitePlayerId: string;
  timeControlMinutes: number | null;
  timeControlIncrementSeconds: number | null;
};

function categoryOf(minutes: number | null, increment: number | null): GameCategory | undefined {
  if (minutes === null || increment === null) return undefined;
  const seconds = minutes * 60 + increment * 40;
  return seconds < 180 ? 'bullet' : seconds < 600 ? 'blitz' : 'rapid';
}

@Injectable()
export class RawProfileRepository implements IProfileRepository {
  constructor(private readonly prisma: PrismaService) {}

  public async findUser(id: string): Promise<ProfileUser | null> {
    const rows = await this.prisma.$queryRaw<UserRow[]>`
      SELECT id, username, role, blocked_reason AS "blockedReason",
             country_code AS "countryCode"
      FROM users
      WHERE id = ${id}
      LIMIT 1
    `;
    const row = rows[0];
    if (!row) return null;
    return {
      id: row.id,
      username: row.username,
      role: row.role === 'admin' ? 'admin' : 'player',
      blockedReason: row.blockedReason ?? undefined,
      countryCode: row.countryCode ?? undefined,
    };
  }

  public async findUsernameOwner(normalized: string): Promise<{ id: string } | null> {
    const rows = await this.prisma.$queryRaw<{ id: string }[]>`
      SELECT id FROM users WHERE username_normalized = ${normalized} LIMIT 1
    `;
    return rows[0] ?? null;
  }

  public async updateUser(id: string, changes: ProfileUserChanges): Promise<ProfileUser> {
    const assignments: Prisma.Sql[] = [];
    if (changes.username !== undefined) {
      assignments.push(Prisma.sql`username = ${changes.username}`);
    }
    if (changes.usernameNormalized !== undefined) {
      assignments.push(Prisma.sql`username_normalized = ${changes.usernameNormalized}`);
    }
    if (changes.countryCode !== undefined) {
      assignments.push(Prisma.sql`country_code = ${changes.countryCode}`);
    }
    assignments.push(Prisma.sql`updated_at = NOW()`);

    await this.prisma.$executeRaw(
      Prisma.sql`UPDATE users SET ${Prisma.join(assignments, ', ')} WHERE id = ${id}`,
    );
    return (await this.findUser(id))!;
  }

  public async findCountry(code: string): Promise<CountryDto | null> {
    const rows = await this.prisma.$queryRaw<CountryRow[]>`
      SELECT code, name_ru AS "nameRu", name_en AS "nameEn"
      FROM countries
      WHERE code = ${code.toUpperCase()}
      LIMIT 1
    `;
    const row = rows[0];
    return row ? { code: row.code, nameRu: row.nameRu, nameEn: row.nameEn } : null;
  }

  public async listCountries(): Promise<CountryDto[]> {
    const rows = await this.prisma.$queryRaw<CountryRow[]>`
      SELECT code, name_ru AS "nameRu", name_en AS "nameEn"
      FROM countries
      ORDER BY name_ru ASC
    `;
    return rows.map((row) => ({ code: row.code, nameRu: row.nameRu, nameEn: row.nameEn }));
  }

  public async statsFor(userId: string): Promise<ProfileStatsDto> {
    const games = await this.prisma.$queryRaw<GameRow[]>`
      SELECT winner, white_player_id AS "whitePlayerId",
             time_control_minutes AS "timeControlMinutes",
             time_control_increment_seconds AS "timeControlIncrementSeconds"
      FROM games
      WHERE (white_player_id = ${userId} OR black_player_id = ${userId})
        AND status = 'finished'
    `;

    const stats: ProfileStatsDto = {
      games: games.length,
      wins: 0,
      losses: 0,
      draws: 0,
      byCategory: {},
      byColor: {
        w: { games: 0, wins: 0, losses: 0, draws: 0 },
        b: { games: 0, wins: 0, losses: 0, draws: 0 },
      },
    };

    for (const game of games) {
      const myColor = game.whitePlayerId === userId ? 'w' : 'b';
      const byColor = stats.byColor[myColor];
      byColor.games += 1;

      if (game.winner === 'draw') {
        stats.draws += 1;
        byColor.draws += 1;
      } else if (game.winner === myColor) {
        stats.wins += 1;
        byColor.wins += 1;
      } else {
        stats.losses += 1;
        byColor.losses += 1;
      }

      const category = categoryOf(game.timeControlMinutes, game.timeControlIncrementSeconds);
      if (category) stats.byCategory[category] = (stats.byCategory[category] ?? 0) + 1;
    }

    return stats;
  }
}
