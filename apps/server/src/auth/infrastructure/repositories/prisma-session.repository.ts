import { Injectable } from '@nestjs/common';

import { ISessionRepository, Session } from '@/auth/domain';
import { PrismaService } from '@/shared/infrastructure';

@Injectable()
export class PrismaSessionRepository implements ISessionRepository {
  constructor(private readonly prisma: PrismaService) {}

  public async findById(id: string): Promise<Session | null> {
    const record = await this.prisma.session.findUnique({ where: { id } });
    return record ? this.toDomain(record) : null;
  }

  public async findActiveByUserId(userId: string): Promise<Session[]> {
    const records = await this.prisma.session.findMany({
      where: {
        userId,
        revokedAt: null,
        usedAt: null,
        expiresAt: { gt: new Date() },
      },
      orderBy: { createdAt: 'desc' },
    });

    return records.map((record) => this.toDomain(record));
  }

  public async save(session: Session): Promise<void> {
    await this.prisma.session.upsert({
      where: { id: session.id },
      create: {
        id: session.id,
        userId: session.userId,
        familyId: session.familyId,
        refreshTokenHash: session.refreshTokenHash,
        userAgent: session.userAgent,
        ip: session.ip,
        createdAt: session.createdAt,
        lastUsedAt: session.lastUsedAt,
        usedAt: session.usedAt,
        revokedAt: session.revokedAt,
        expiresAt: session.expiresAt,
      },
      update: {
        lastUsedAt: session.lastUsedAt,
        usedAt: session.usedAt,
        revokedAt: session.revokedAt,
      },
    });
  }

  public async consume(id: string, at: Date): Promise<boolean> {
    const result = await this.prisma.session.updateMany({
      where: { id, usedAt: null, revokedAt: null },
      data: { usedAt: at, lastUsedAt: at },
    });

    return result.count === 1;
  }

  public async revokeFamily(familyId: string, at: Date): Promise<void> {
    await this.prisma.session.updateMany({
      where: { familyId, revokedAt: null },
      data: { revokedAt: at },
    });
  }

  public async revokeAllForUser(userId: string, at: Date): Promise<void> {
    await this.prisma.session.updateMany({
      where: { userId, revokedAt: null },
      data: { revokedAt: at },
    });
  }

  private toDomain(record: {
    id: string;
    userId: string;
    familyId: string;
    refreshTokenHash: string;
    userAgent: string | null;
    ip: string | null;
    createdAt: Date;
    lastUsedAt: Date;
    usedAt: Date | null;
    revokedAt: Date | null;
    expiresAt: Date;
  }): Session {
    return Session.restore(record.id, {
      userId: record.userId,
      familyId: record.familyId,
      refreshTokenHash: record.refreshTokenHash,
      userAgent: record.userAgent ?? undefined,
      ip: record.ip ?? undefined,
      createdAt: record.createdAt,
      lastUsedAt: record.lastUsedAt,
      usedAt: record.usedAt ?? undefined,
      revokedAt: record.revokedAt ?? undefined,
      expiresAt: record.expiresAt,
    });
  }
}
