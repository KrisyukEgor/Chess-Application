import { Injectable } from '@nestjs/common';

import { IUserRepository, User, UserId } from '@/auth/domain';
import { PrismaService } from '@/shared/infrastructure';

@Injectable()
export class PrismaUserRepository implements IUserRepository {
  constructor(private readonly prisma: PrismaService) {}

  public async findById(id: UserId): Promise<User | null> {
    const record = await this.prisma.user.findUnique({
      where: { id: id.value },
    });

    if (!record) {
      return null;
    }

    return User.restore(UserId.create(record.id), {
      email: record.email,
      username: record.username,
      passwordHash: record.passwordHash,
      refreshToken: record.refreshToken ?? undefined,
      created_at: record.createdAt,
      updated_at: record.updatedAt,
    });
  }

  public async findByEmail(email: string): Promise<User | null> {
    const record = await this.prisma.user.findUnique({
      where: { email: email.toLowerCase().trim() },
    });

    if (!record) {
      return null;
    }

    return User.restore(UserId.create(record.id), {
      email: record.email,
      username: record.username,
      passwordHash: record.passwordHash,
      refreshToken: record.refreshToken ?? undefined,
      created_at: record.createdAt,
      updated_at: record.updatedAt,
    });
  }

  public async save(user: User): Promise<void> {
    await this.prisma.user.upsert({
      where: { id: user.id },
      create: {
        id: user.id,
        email: user.email,
        username: user.username,
        passwordHash: user.password,
        refreshToken: user.refreshToken,
        createdAt: user.created_at,
        updatedAt: user.updated_at,
      },
      update: {
        email: user.email,
        username: user.username,
        passwordHash: user.password,
        refreshToken: user.refreshToken,
        updatedAt: user.updated_at,
      },
    });
  }
}
