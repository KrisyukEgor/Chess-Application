import { Color, RoomStatus } from '@chess/shared';
import { Injectable } from '@nestjs/common';

import { UserId } from '@/auth/domain';
import { GameId } from '@/game/domain';
import { IRoomRepository, Room, RoomCode, RoomId } from '@/room/domain';
import { PrismaService } from '@/shared/infrastructure';

@Injectable()
export class PrismaRoomRepository implements IRoomRepository {
  constructor(private readonly prisma: PrismaService) {}

  public async findById(id: RoomId): Promise<Room | null> {
    const record = await this.prisma.room.findUnique({ where: { id: id.value } });
    return record ? this.toDomain(record) : null;
  }

  public async findByCode(code: RoomCode): Promise<Room | null> {
    const record = await this.prisma.room.findUnique({ where: { code: code.code } });
    return record ? this.toDomain(record) : null;
  }

  public async hasWaitingRoom(userId: UserId): Promise<boolean> {
    const count = await this.prisma.room.count({
      where: {
        creatorId: userId.value,
        status: 'waiting',
        expiresAt: { gt: new Date() },
      },
    });
    return count > 0;
  }

  public async hasActiveGame(userId: UserId): Promise<boolean> {
    const count = await this.prisma.game.count({
      where: {
        status: 'in_progress',
        OR: [{ whitePlayerId: userId.value }, { blackPlayerId: userId.value }],
      },
    });
    return count > 0;
  }

  public async closeWaitingRooms(userId: UserId, now: Date): Promise<void> {
    await this.prisma.room.updateMany({
      where: { creatorId: userId.value, status: 'waiting' },
      data: { status: 'closed', expiresAt: now },
    });
  }

  public async save(room: Room): Promise<void> {
    const record = this.toRecord(room);
    await this.prisma.room.upsert({
      where: { id: room.id },
      create: { id: room.id, ...record },
      update: record,
    });
  }

  public async delete(id: RoomId): Promise<void> {
    await this.prisma.room.delete({ where: { id: id.value } });
  }

  private toRecord(room: Room) {
    return {
      code: room.code,
      creatorId: room.creatorId.value,
      creatorColor: room.creatorColor,
      whitePlayerId: room.whitePlayerId?.value ?? null,
      blackPlayerId: room.blackPlayerId?.value ?? null,
      observers: room.observers.map((observer) => observer.value),
      timeControlMinutes: room.timeControl?.minutes ?? null,
      timeControlIncrementSeconds: room.timeControl?.incrementSeconds ?? null,
      allowObservers: room.allowObservers,
      gameId: room.gameId?.value ?? null,
      status: room.status,
      createdAt: room.createdAt,
      expiresAt: room.expiresAt,
      rematchRequestedBy: room.rematchRequestedBy?.value ?? null,
    };
  }

  private toDomain(record: {
    id: string;
    code: string;
    creatorId: string;
    creatorColor: string;
    whitePlayerId: string | null;
    blackPlayerId: string | null;
    observers: string[];
    timeControlMinutes: number | null;
    timeControlIncrementSeconds: number | null;
    allowObservers: boolean;
    gameId: string | null;
    status: string;
    createdAt: Date;
    expiresAt: Date;
    rematchRequestedBy: string | null;
  }): Room {
    const timeControl =
      record.timeControlMinutes !== null && record.timeControlIncrementSeconds !== null
        ? {
            minutes: record.timeControlMinutes,
            incrementSeconds: record.timeControlIncrementSeconds,
          }
        : undefined;

    return Room.restore(RoomId.create(record.id), {
      code: RoomCode.create(record.code),
      creatorId: UserId.create(record.creatorId),
      creatorColor: record.creatorColor as Color,
      whitePlayerId: record.whitePlayerId ? UserId.create(record.whitePlayerId) : undefined,
      blackPlayerId: record.blackPlayerId ? UserId.create(record.blackPlayerId) : undefined,
      observers: record.observers.map((observer) => UserId.create(observer)),
      timeControl,
      allowObservers: record.allowObservers,
      gameId: record.gameId ? GameId.create(record.gameId) : undefined,
      status: record.status as RoomStatus,
      createdAt: record.createdAt,
      expiresAt: record.expiresAt,
      rematchRequestedBy: record.rematchRequestedBy
        ? UserId.create(record.rematchRequestedBy)
        : undefined,
    });
  }
}
