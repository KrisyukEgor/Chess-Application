import { Injectable } from '@nestjs/common';

import { EmailMessage, EmailOutboxRecord, IEmailOutboxRepository } from '@/auth/application';
import { EMAIL_MAX_ATTEMPTS } from '@/auth/application/auth.constants';
import { PrismaService } from '@/shared/infrastructure';

interface EmailOutboxRow {
  id: string;
  to: string;
  kind: string;
  subject: string;
  body: string;
  attempts: number;
  next_attempt_at: Date;
}

@Injectable()
export class RawEmailOutboxRepository implements IEmailOutboxRepository {
  constructor(private readonly prisma: PrismaService) {}

  public async enqueue(message: EmailMessage): Promise<void> {
    await this.prisma.$executeRaw`
      INSERT INTO email_outbox ("to", kind, subject, body)
      VALUES (${message.to}, ${message.kind}, ${message.subject}, ${message.body})
    `;
  }

  public async findDue(at: Date, limit: number): Promise<EmailOutboxRecord[]> {
    const rows = await this.prisma.$queryRaw<EmailOutboxRow[]>`
      SELECT id, "to", kind, subject, body, attempts, next_attempt_at
      FROM email_outbox
      WHERE sent_at IS NULL
        AND attempts < ${EMAIL_MAX_ATTEMPTS}
        AND next_attempt_at <= ${at}
      ORDER BY created_at ASC
      LIMIT ${limit}
    `;

    return rows.map((record) => ({
      id: record.id,
      to: record.to,
      kind: record.kind,
      subject: record.subject,
      body: record.body,
      attempts: record.attempts,
      nextAttemptAt: record.next_attempt_at,
    }));
  }

  public async countSentSince(to: string, since: Date): Promise<number> {
    const rows = await this.prisma.$queryRaw<{ count: number }[]>`
      SELECT COUNT(*)::int AS count FROM email_outbox WHERE "to" = ${to} AND sent_at >= ${since}
    `;
    return rows[0].count;
  }

  public async markSent(id: string, at: Date): Promise<void> {
    await this.prisma.$executeRaw`
      UPDATE email_outbox SET sent_at = ${at}, error = NULL WHERE id = ${id}
    `;
  }

  public async markFailed(id: string, error: string, nextAttemptAt?: Date): Promise<void> {
    await this.prisma.$executeRaw`
      UPDATE email_outbox
      SET error = ${error}, attempts = attempts + 1, next_attempt_at = ${nextAttemptAt ?? new Date()}
      WHERE id = ${id}
    `;
  }

  public async postpone(id: string, nextAttemptAt: Date): Promise<void> {
    await this.prisma.$executeRaw`
      UPDATE email_outbox SET next_attempt_at = ${nextAttemptAt} WHERE id = ${id}
    `;
  }
}
