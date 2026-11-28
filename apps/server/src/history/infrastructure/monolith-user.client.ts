import { Injectable } from '@nestjs/common';

import type { IUserClient } from '@/history/application';
import { PrismaService } from '@/shared/infrastructure';

@Injectable()
export class MonolithUserClient implements IUserClient {
  constructor(private readonly prisma: PrismaService) {}

  public async displayNames(userIds: string[]): Promise<Record<string, string>> {
    const users = await this.prisma.user.findMany({
      where: { id: { in: userIds } },
      select: { id: true, username: true },
    });
    return Object.fromEntries(users.map((user) => [user.id, user.username]));
  }

  public async isFriend(): Promise<boolean> {
    // shortcut: друзей ещё нет (этап 4); пока историю видит только владелец.
    return false;
  }
}
