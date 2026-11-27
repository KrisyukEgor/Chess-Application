import { Injectable } from '@nestjs/common';

import { IUserRepository, User, UserId } from '@/auth/domain';
import { PrismaService } from '@/shared/infrastructure';

@Injectable()
export class PrismaUserRepository implements IUserRepository {
  constructor(private readonly prisma: PrismaService) {}

  public async findById(id: UserId): Promise<User | null> {
    const record = await this.prisma.user.findUnique({ where: { id: id.value } });
    return record ? this.toDomain(record) : null;
  }

  public async findByEmail(email: string): Promise<User | null> {
    const record = await this.prisma.user.findUnique({
      where: { email: User.normalizeEmail(email) },
    });
    return record ? this.toDomain(record) : null;
  }

  public async findByUsernameNormalized(username: string): Promise<User | null> {
    const record = await this.prisma.user.findUnique({
      where: { usernameNormalized: User.normalizeUsername(username) },
    });
    return record ? this.toDomain(record) : null;
  }

  public async save(user: User): Promise<void> {
    await this.prisma.user.upsert({
      where: { id: user.id },
      create: {
        id: user.id,
        email: user.email,
        username: user.username,
        usernameNormalized: user.usernameNormalized,
        passwordHash: user.password,
        role: user.role,
        consentAt: user.consentAt,
        emailVerifiedAt: user.emailVerifiedAt,
        blockedReason: user.blockedReason,
        createdAt: user.created_at,
        updatedAt: user.updated_at,
      },
      update: {
        email: user.email,
        username: user.username,
        usernameNormalized: user.usernameNormalized,
        passwordHash: user.password,
        role: user.role,
        emailVerifiedAt: user.emailVerifiedAt,
        blockedReason: user.blockedReason,
        updatedAt: user.updated_at,
      },
    });
  }

  public async deleteExpiredUnverified(before: Date): Promise<number> {
    const expired = await this.prisma.user.findMany({
      where: { emailVerifiedAt: null, createdAt: { lt: before } },
      select: { id: true },
    });

    if (expired.length === 0) {
      return 0;
    }

    const ids = expired.map((user) => user.id);
    await this.prisma.$transaction([
      this.prisma.session.deleteMany({ where: { userId: { in: ids } } }),
      this.prisma.emailToken.deleteMany({ where: { userId: { in: ids } } }),
      this.prisma.user.deleteMany({ where: { id: { in: ids } } }),
    ]);

    return ids.length;
  }

  private toDomain(record: {
    id: string;
    email: string;
    username: string;
    usernameNormalized: string;
    passwordHash: string;
    role: string;
    consentAt: Date;
    emailVerifiedAt: Date | null;
    blockedReason: string | null;
    createdAt: Date;
    updatedAt: Date;
  }): User {
    return User.restore(UserId.create(record.id), {
      email: record.email,
      username: record.username,
      usernameNormalized: record.usernameNormalized,
      passwordHash: record.passwordHash,
      role: record.role === 'admin' ? 'admin' : 'player',
      consentAt: record.consentAt,
      emailVerifiedAt: record.emailVerifiedAt ?? undefined,
      blockedReason: record.blockedReason ?? undefined,
      created_at: record.createdAt,
      updated_at: record.updatedAt,
    });
  }
}
