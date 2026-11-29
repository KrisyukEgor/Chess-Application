import type { CountryDto, GameCategory, ProfileStatsDto } from '@chess/shared';
import { Injectable } from '@nestjs/common';

import {
  IProfileRepository,
  ProfileUser,
  ProfileUserChanges,
} from '@/profile/domain';
import { PrismaService } from '@/shared/infrastructure';

function categoryOf(minutes: number | null, increment: number | null): GameCategory | undefined {
  if (minutes === null || increment === null) return undefined;
  const seconds = minutes * 60 + increment * 40;
  return seconds < 180 ? 'bullet' : seconds < 600 ? 'blitz' : 'rapid';
}

@Injectable()
export class PrismaProfileRepository implements IProfileRepository {
  constructor(private readonly prisma: PrismaService) {}

  public async findUser(id: string): Promise<ProfileUser | null> {
    const row = await this.prisma.user.findUnique({
      where: { id },
      select: {
        id: true,
        username: true,
        role: true,
        blockedReason: true,
        countryCode: true,
      },
    });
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
    return this.prisma.user.findUnique({
      where: { usernameNormalized: normalized },
      select: { id: true },
    });
  }

  public async updateUser(id: string, changes: ProfileUserChanges): Promise<ProfileUser> {
    await this.prisma.user.update({ where: { id }, data: changes });
    return (await this.findUser(id))!;
  }

  public async findCountry(code: string): Promise<CountryDto | null> {
    const row = await this.prisma.country.findUnique({ where: { code: code.toUpperCase() } });
    if (!row) return null;
    return { code: row.code, nameRu: row.nameRu, nameEn: row.nameEn };
  }

  public async listCountries(): Promise<CountryDto[]> {
    const rows = await this.prisma.country.findMany({ orderBy: { nameRu: 'asc' } });
    return rows.map((row) => ({ code: row.code, nameRu: row.nameRu, nameEn: row.nameEn }));
  }

  public async statsFor(userId: string): Promise<ProfileStatsDto> {
    const games = await this.prisma.game.findMany({
      where: {
        OR: [{ whitePlayerId: userId }, { blackPlayerId: userId }],
        status: 'finished',
      },
      select: {
        winner: true,
        whitePlayerId: true,
        blackPlayerId: true,
        timeControlMinutes: true,
        timeControlIncrementSeconds: true,
      },
    });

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
