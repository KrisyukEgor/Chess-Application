import { Injectable } from '@nestjs/common';

import type { IUserDirectory, UserDirectoryEntry } from '@/friends/application';
import { PrismaService } from '@/shared/infrastructure';

const ONLINE_WINDOW_MS = 2 * 60 * 1000;

@Injectable()
export class MonolithUserDirectory implements IUserDirectory {
  constructor(private readonly prisma: PrismaService) {}

  public async search(
    prefix: string,
    limit: number,
    excludeIds: string[],
  ): Promise<UserDirectoryEntry[]> {
    const users = await this.prisma.user.findMany({
      where: {
        usernameNormalized: { startsWith: prefix.toLowerCase() },
        role: 'player',
        blockedReason: null,
        id: { notIn: excludeIds },
      },
      select: { id: true, username: true },
      take: limit,
      orderBy: { usernameNormalized: 'asc' },
    });
    const ids = users.map((user) => user.id);
    const [online, inGame] = await Promise.all([
      this.onlineByIds(ids),
      this.inGameByIds(ids),
    ]);
    return users.map((user) => ({
      id: user.id,
      username: user.username,
      online: online[user.id] ?? false,
      inGame: inGame[user.id] ?? false,
    }));
  }

  public async displayNames(ids: string[]): Promise<Record<string, string>> {
    const users = await this.prisma.user.findMany({
      where: { id: { in: ids } },
      select: { id: true, username: true },
    });
    return Object.fromEntries(users.map((user) => [user.id, user.username]));
  }

  public async onlineByIds(ids: string[]): Promise<Record<string, boolean>> {
    const sessions = await this.prisma.session.findMany({
      where: {
        userId: { in: ids },
        revokedAt: null,
        lastUsedAt: { gte: new Date(Date.now() - ONLINE_WINDOW_MS) },
      },
      select: { userId: true },
    });
    return Object.fromEntries(sessions.map((session) => [session.userId, true]));
  }

  public async inGameByIds(ids: string[]): Promise<Record<string, boolean>> {
    const games = await this.prisma.game.findMany({
      where: {
        status: 'in_progress',
        OR: [{ whitePlayerId: { in: ids } }, { blackPlayerId: { in: ids } }],
      },
      select: { whitePlayerId: true, blackPlayerId: true },
    });
    const result: Record<string, boolean> = {};
    for (const game of games) {
      if (game.whitePlayerId) result[game.whitePlayerId] = true;
      if (game.blackPlayerId) result[game.blackPlayerId] = true;
    }
    return result;
  }

  public async isVisible(id: string): Promise<boolean> {
    const user = await this.prisma.user.findUnique({
      where: { id },
      select: { role: true, blockedReason: true },
    });
    return Boolean(user && user.role === 'player' && !user.blockedReason);
  }
}
