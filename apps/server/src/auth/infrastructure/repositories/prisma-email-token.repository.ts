import { Injectable } from '@nestjs/common';

import { EmailTokenKind, EmailTokenRecord, IEmailTokenRepository } from '@/auth/application';
import { PrismaService } from '@/shared/infrastructure';

@Injectable()
export class PrismaEmailTokenRepository implements IEmailTokenRepository {
  constructor(private readonly prisma: PrismaService) {}

  public async create(record: Omit<EmailTokenRecord, 'consumedAt'>): Promise<void> {
    await this.prisma.emailToken.create({
      data: {
        id: record.id,
        userId: record.userId,
        kind: record.kind,
        tokenHash: record.tokenHash,
        expiresAt: record.expiresAt,
      },
    });
  }

  public async findValid(
    tokenHash: string,
    kind: EmailTokenKind,
  ): Promise<EmailTokenRecord | null> {
    const record = await this.prisma.emailToken.findFirst({
      where: {
        tokenHash,
        kind,
        consumedAt: null,
        expiresAt: { gt: new Date() },
      },
    });

    if (!record) {
      return null;
    }

    return {
      id: record.id,
      userId: record.userId,
      kind: record.kind as EmailTokenKind,
      tokenHash: record.tokenHash,
      expiresAt: record.expiresAt,
      consumedAt: record.consumedAt ?? undefined,
    };
  }

  public async consume(id: string, at: Date): Promise<void> {
    await this.prisma.emailToken.update({
      where: { id },
      data: { consumedAt: at },
    });
  }

  public async invalidate(userId: string, kind: EmailTokenKind, at: Date): Promise<void> {
    await this.prisma.emailToken.updateMany({
      where: { userId, kind, consumedAt: null },
      data: { consumedAt: at },
    });
  }
}
