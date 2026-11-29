import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';

import { IUserRepository, User, UserId } from '@/auth/domain';
import { PrismaService } from '@/shared/infrastructure';

const DELETED_PLAYER_NAME = 'Удалённый игрок';

interface UserRow {
  id: string;
  email: string;
  username: string;
  username_normalized: string;
  password_hash: string;
  role: string;
  country_code: string | null;
  consent_at: Date;
  email_verified_at: Date | null;
  blocked_reason: string | null;
  created_at: Date;
  updated_at: Date;
}

interface GameRow {
  id: string;
  white_player_id: string;
  status: string;
}

@Injectable()
export class RawUserRepository implements IUserRepository {
  constructor(private readonly prisma: PrismaService) {}

  public async findById(id: UserId): Promise<User | null> {
    const rows = await this.prisma.$queryRaw<UserRow[]>`
      SELECT * FROM users WHERE id = ${id.value}
    `;
    return rows[0] ? this.toDomain(rows[0]) : null;
  }

  public async findByEmail(email: string): Promise<User | null> {
    const rows = await this.prisma.$queryRaw<UserRow[]>`
      SELECT * FROM users WHERE email = ${User.normalizeEmail(email)}
    `;
    return rows[0] ? this.toDomain(rows[0]) : null;
  }

  public async findByUsernameNormalized(username: string): Promise<User | null> {
    const rows = await this.prisma.$queryRaw<UserRow[]>`
      SELECT * FROM users WHERE username_normalized = ${User.normalizeUsername(username)}
    `;
    return rows[0] ? this.toDomain(rows[0]) : null;
  }

  public async save(user: User): Promise<void> {
    await this.prisma.$executeRaw`
      INSERT INTO users (
        id, email, username, username_normalized, password_hash, role, country_code,
        consent_at, email_verified_at, blocked_reason, created_at, updated_at
      ) VALUES (
        ${user.id}, ${user.email}, ${user.username}, ${user.usernameNormalized},
        ${user.password}, ${user.role}, ${user.countryCode ?? null},
        ${user.consentAt}, ${user.emailVerifiedAt ?? null}, ${user.blockedReason ?? null},
        ${user.created_at}, ${user.updated_at}
      )
      ON CONFLICT (id) DO UPDATE SET
        email = EXCLUDED.email,
        username = EXCLUDED.username,
        username_normalized = EXCLUDED.username_normalized,
        password_hash = EXCLUDED.password_hash,
        role = EXCLUDED.role,
        country_code = EXCLUDED.country_code,
        email_verified_at = EXCLUDED.email_verified_at,
        blocked_reason = EXCLUDED.blocked_reason,
        updated_at = EXCLUDED.updated_at
    `;
  }

  public async deleteAccount(userId: UserId, email: string): Promise<void> {
    const id = userId.value;
    const now = new Date();
    const games = await this.prisma.$queryRaw<GameRow[]>`
      SELECT id, white_player_id, status
      FROM games
      WHERE white_player_id = ${id} OR black_player_id = ${id}
    `;

    const gameUpdates = games.map((game) => {
      const asWhite = game.white_player_id === id;
      const finish =
        game.status === 'in_progress'
          ? Prisma.sql`, status = 'finished', winner = ${asWhite ? 'b' : 'w'}, reason = 'resignation', finished_at = ${now}`
          : Prisma.empty;
      const nameColumn = asWhite ? Prisma.sql`white_name` : Prisma.sql`black_name`;
      return this.prisma.$executeRaw(Prisma.sql`
        UPDATE games SET ${nameColumn} = ${DELETED_PLAYER_NAME}${finish} WHERE id = ${game.id}
      `);
    });

    await this.prisma.$transaction([
      this.prisma.$executeRaw`DELETE FROM sessions WHERE user_id = ${id}`,
      ...gameUpdates,
      this.prisma.$executeRaw`
        DELETE FROM rooms
        WHERE creator_id = ${id} OR white_player_id = ${id} OR black_player_id = ${id}
          OR ${id} = ANY(observers)
      `,
      this.prisma.$executeRaw`
        DELETE FROM friend_invitations WHERE inviter_id = ${id} OR invitee_id = ${id}
      `,
      this.prisma.$executeRaw`
        DELETE FROM friend_requests WHERE requester_id = ${id} OR addressee_id = ${id}
      `,
      this.prisma.$executeRaw`
        DELETE FROM friendships WHERE user_id = ${id} OR friend_id = ${id}
      `,
      this.prisma.$executeRaw`
        DELETE FROM blocks WHERE user_id = ${id} OR blocked_id = ${id}
      `,
      this.prisma.$executeRaw`DELETE FROM email_tokens WHERE user_id = ${id}`,
      this.prisma.$executeRaw`DELETE FROM email_outbox WHERE "to" = ${email}`,
      this.prisma.$executeRaw`DELETE FROM users WHERE id = ${id}`,
    ]);
  }

  public async deleteExpiredUnverified(before: Date): Promise<number> {
    const expired = await this.prisma.$queryRaw<{ id: string }[]>`
      SELECT id FROM users WHERE email_verified_at IS NULL AND created_at < ${before}
    `;

    if (expired.length === 0) {
      return 0;
    }

    const ids = expired.map((user) => user.id);
    await this.prisma.$transaction([
      this.prisma.$executeRaw(Prisma.sql`
        DELETE FROM sessions WHERE user_id IN (${Prisma.join(ids)})
      `),
      this.prisma.$executeRaw(Prisma.sql`
        DELETE FROM email_tokens WHERE user_id IN (${Prisma.join(ids)})
      `),
      this.prisma.$executeRaw(Prisma.sql`
        DELETE FROM users WHERE id IN (${Prisma.join(ids)})
      `),
    ]);

    return ids.length;
  }

  private toDomain(record: UserRow): User {
    return User.restore(UserId.create(record.id), {
      email: record.email,
      username: record.username,
      usernameNormalized: record.username_normalized,
      passwordHash: record.password_hash,
      role: record.role === 'admin' ? 'admin' : 'player',
      countryCode: record.country_code ?? undefined,
      consentAt: record.consent_at,
      emailVerifiedAt: record.email_verified_at ?? undefined,
      blockedReason: record.blocked_reason ?? undefined,
      created_at: record.created_at,
      updated_at: record.updated_at,
    });
  }
}
