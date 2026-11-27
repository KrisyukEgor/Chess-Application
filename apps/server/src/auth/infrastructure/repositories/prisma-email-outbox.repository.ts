import { Injectable } from '@nestjs/common';

import { EmailMessage, EmailOutboxRecord, IEmailOutboxRepository } from '@/auth/application';
import { EMAIL_MAX_ATTEMPTS } from '@/auth/application/auth.constants';
import { PrismaService } from '@/shared/infrastructure';

@Injectable()
export class PrismaEmailOutboxRepository implements IEmailOutboxRepository {
  constructor(private readonly prisma: PrismaService) {}

  public async enqueue(message: EmailMessage): Promise<void> {
    await this.prisma.emailOutbox.create({
      data: {
        to: message.to,
        kind: message.kind,
        subject: message.subject,
        body: message.body,
      },
    });
  }

  public async findDue(at: Date, limit: number): Promise<EmailOutboxRecord[]> {
    const records = await this.prisma.emailOutbox.findMany({
      where: {
        sentAt: null,
        attempts: { lt: EMAIL_MAX_ATTEMPTS },
        nextAttemptAt: { lte: at },
      },
      orderBy: { createdAt: 'asc' },
      take: limit,
    });

    return records.map((record) => ({
      id: record.id,
      to: record.to,
      kind: record.kind,
      subject: record.subject,
      body: record.body,
      attempts: record.attempts,
      nextAttemptAt: record.nextAttemptAt,
    }));
  }

  public async countSentSince(to: string, since: Date): Promise<number> {
    return this.prisma.emailOutbox.count({
      where: { to, sentAt: { gte: since } },
    });
  }

  public async markSent(id: string, at: Date): Promise<void> {
    await this.prisma.emailOutbox.update({
      where: { id },
      data: { sentAt: at, error: null },
    });
  }

  public async markFailed(id: string, error: string, nextAttemptAt?: Date): Promise<void> {
    await this.prisma.emailOutbox.update({
      where: { id },
      data: {
        error,
        attempts: { increment: 1 },
        nextAttemptAt: nextAttemptAt ?? new Date(),
      },
    });
  }

  public async postpone(id: string, nextAttemptAt: Date): Promise<void> {
    await this.prisma.emailOutbox.update({
      where: { id },
      data: { nextAttemptAt },
    });
  }
}
