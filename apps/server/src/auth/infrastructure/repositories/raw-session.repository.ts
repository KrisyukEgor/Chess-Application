import { Injectable } from '@nestjs/common';

import { ISessionRepository, Session } from '@/auth/domain';
import { PrismaService } from '@/shared/infrastructure';

interface SessionRow {
  id: string;
  user_id: string;
  family_id: string;
  refresh_token_hash: string;
  user_agent: string | null;
  ip: string | null;
  created_at: Date;
  last_used_at: Date;
  used_at: Date | null;
  revoked_at: Date | null;
  expires_at: Date;
}

@Injectable()
export class RawSessionRepository implements ISessionRepository {
  constructor(private readonly prisma: PrismaService) {}

  public async findById(id: string): Promise<Session | null> {
    const rows = await this.prisma.$queryRaw<SessionRow[]>`
      SELECT * FROM sessions WHERE id = ${id}
    `;
    return rows[0] ? this.toDomain(rows[0]) : null;
  }

  public async findActiveByUserId(userId: string): Promise<Session[]> {
    const rows = await this.prisma.$queryRaw<SessionRow[]>`
      SELECT * FROM sessions
      WHERE user_id = ${userId}
        AND revoked_at IS NULL
        AND used_at IS NULL
        AND expires_at > ${new Date()}
      ORDER BY created_at DESC
    `;

    return rows.map((record) => this.toDomain(record));
  }

  public async save(session: Session): Promise<void> {
    await this.prisma.$executeRaw`
      INSERT INTO sessions (
        id, user_id, family_id, refresh_token_hash, user_agent, ip,
        created_at, last_used_at, used_at, revoked_at, expires_at
      ) VALUES (
        ${session.id}, ${session.userId}, ${session.familyId}, ${session.refreshTokenHash},
        ${session.userAgent ?? null}, ${session.ip ?? null},
        ${session.createdAt}, ${session.lastUsedAt}, ${session.usedAt ?? null},
        ${session.revokedAt ?? null}, ${session.expiresAt}
      )
      ON CONFLICT (id) DO UPDATE SET
        last_used_at = EXCLUDED.last_used_at,
        used_at = EXCLUDED.used_at,
        revoked_at = EXCLUDED.revoked_at
    `;
  }

  public async consume(id: string, at: Date): Promise<boolean> {
    const affected = await this.prisma.$executeRaw`
      UPDATE sessions SET used_at = ${at}, last_used_at = ${at}
      WHERE id = ${id} AND used_at IS NULL AND revoked_at IS NULL
    `;
    return affected === 1;
  }

  public async revokeFamily(familyId: string, at: Date): Promise<void> {
    await this.prisma.$executeRaw`
      UPDATE sessions SET revoked_at = ${at}
      WHERE family_id = ${familyId} AND revoked_at IS NULL
    `;
  }

  public async revokeAllForUser(userId: string, at: Date): Promise<void> {
    await this.prisma.$executeRaw`
      UPDATE sessions SET revoked_at = ${at}
      WHERE user_id = ${userId} AND revoked_at IS NULL
    `;
  }

  private toDomain(record: SessionRow): Session {
    return Session.restore(record.id, {
      userId: record.user_id,
      familyId: record.family_id,
      refreshTokenHash: record.refresh_token_hash,
      userAgent: record.user_agent ?? undefined,
      ip: record.ip ?? undefined,
      createdAt: record.created_at,
      lastUsedAt: record.last_used_at,
      usedAt: record.used_at ?? undefined,
      revokedAt: record.revoked_at ?? undefined,
      expiresAt: record.expires_at,
    });
  }
}
