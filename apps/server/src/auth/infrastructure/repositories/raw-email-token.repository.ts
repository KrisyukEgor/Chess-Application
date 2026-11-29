import { Injectable } from '@nestjs/common';

import { EmailTokenKind, EmailTokenRecord, IEmailTokenRepository } from '@/auth/application';
import { PrismaService } from '@/shared/infrastructure';

interface EmailTokenRow {
  id: string;
  user_id: string;
  kind: string;
  token_hash: string;
  expires_at: Date;
  consumed_at: Date | null;
}

@Injectable()
export class RawEmailTokenRepository implements IEmailTokenRepository {
  constructor(private readonly prisma: PrismaService) {}

  public async create(record: Omit<EmailTokenRecord, 'consumedAt'>): Promise<void> {
    await this.prisma.$executeRaw`
      INSERT INTO email_tokens (id, user_id, kind, token_hash, expires_at)
      VALUES (${record.id}, ${record.userId}, ${record.kind}, ${record.tokenHash}, ${record.expiresAt})
    `;
  }

  public async findValid(
    tokenHash: string,
    kind: EmailTokenKind,
  ): Promise<EmailTokenRecord | null> {
    const rows = await this.prisma.$queryRaw<EmailTokenRow[]>`
      SELECT id, user_id, kind, token_hash, expires_at, consumed_at
      FROM email_tokens
      WHERE token_hash = ${tokenHash}
        AND kind = ${kind}
        AND consumed_at IS NULL
        AND expires_at > ${new Date()}
      LIMIT 1
    `;

    if (!rows[0]) {
      return null;
    }

    return {
      id: rows[0].id,
      userId: rows[0].user_id,
      kind: rows[0].kind as EmailTokenKind,
      tokenHash: rows[0].token_hash,
      expiresAt: rows[0].expires_at,
      consumedAt: rows[0].consumed_at ?? undefined,
    };
  }

  public async consume(id: string, at: Date): Promise<void> {
    await this.prisma.$executeRaw`
      UPDATE email_tokens SET consumed_at = ${at} WHERE id = ${id}
    `;
  }

  public async invalidate(userId: string, kind: EmailTokenKind, at: Date): Promise<void> {
    await this.prisma.$executeRaw`
      UPDATE email_tokens SET consumed_at = ${at}
      WHERE user_id = ${userId} AND kind = ${kind} AND consumed_at IS NULL
    `;
  }
}
