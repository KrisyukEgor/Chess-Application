import { Injectable } from '@nestjs/common';

import type { IGameAccessClient } from '@/game/application';
import { PrismaService } from '@/shared/infrastructure';

@Injectable()
export class MonolithGameAccessClient implements IGameAccessClient {
  constructor(private readonly prisma: PrismaService) {}

  public async canAccess(gameId: string, userId: string): Promise<boolean> {
    const game = await this.prisma.game.findUnique({
      where: { id: gameId },
      select: { whitePlayerId: true, blackPlayerId: true },
    });
    if (!game) return false;
    if (game.whitePlayerId === userId || game.blackPlayerId === userId) return true;

    const room = await this.prisma.room.findFirst({
      where: {
        gameId,
        allowObservers: true,
        observers: { has: userId },
      },
      select: { id: true },
    });
    return Boolean(room);
  }
}
