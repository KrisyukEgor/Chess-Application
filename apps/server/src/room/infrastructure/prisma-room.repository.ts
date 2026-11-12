import { Injectable } from '@nestjs/common';
import { RoomStatus } from '@chess/shared';

import { UserId } from '@/auth/domain/value-objects/user-id.vo';
import { GameId } from '@/game/domain/value-objects';
import { IRoomRepository, Room, RoomId } from '@/room/domain';
import { PrismaService } from '@/shared/infrastructure';

@Injectable()
export class PrismaRoomRepository implements IRoomRepository {
  constructor(private readonly prisma: PrismaService) {}

  public async findById(id: RoomId): Promise<Room | null> {
    const record = await this.prisma.room.findUnique({
      where: { id: id.value },
    });

    if (!record) {
      return null;
    }

    return this.toDomain(record);
  }

  public async findAllWaiting(): Promise<Room[]> {
    const records = await this.prisma.room.findMany({
      where: { status: 'waiting' },
      orderBy: { createdAt: 'desc' },
    });

    return records.map((record) => this.toDomain(record));
  }

  public async save(room: Room): Promise<void> {
    await this.prisma.room.upsert({
      where: { id: room.id },
      create: {
        id: room.id,
        name: room.name,
        hostId: room.hostId.value,
        guestId: room.guestId?.value,
        gameId: room.gameId?.value,
        status: room.status,
        createdAt: room['props'].createdAt,
      },
      update: {
        name: room.name,
        hostId: room.hostId.value,
        guestId: room.guestId?.value,
        gameId: room.gameId?.value,
        status: room.status,
      },
    });
  }

  public async delete(id: RoomId): Promise<void> {
    await this.prisma.room.delete({
      where: { id: id.value },
    });
  }

  private toDomain(record: {
    id: string;
    name: string;
    hostId: string;
    guestId: string | null;
    gameId: string | null;
    status: string;
    createdAt: Date;
  }): Room {
    return Room.restore(RoomId.create(record.id), {
      name: record.name,
      hostId: UserId.create(record.hostId),
      guestId: record.guestId ? UserId.create(record.guestId) : undefined,
      gameId: record.gameId ? GameId.create(record.gameId) : undefined,
      status: record.status as RoomStatus,
      createdAt: record.createdAt,
    });
  }
}

