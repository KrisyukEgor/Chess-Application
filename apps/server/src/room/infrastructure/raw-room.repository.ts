import { Color, RoomStatus } from '@chess/shared';
import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';

import { UserId } from '@/auth/domain';
import { GameId } from '@/game/domain';
import { IRoomRepository, Room, RoomCode, RoomId } from '@/room/domain';
import { PrismaService } from '@/shared/infrastructure';

interface RoomRow {
  id: string;
  code: string;
  creator_id: string;
  creator_color: string;
  white_player_id: string | null;
  black_player_id: string | null;
  observers: string[];
  time_control_minutes: number | null;
  time_control_increment_seconds: number | null;
  allow_observers: boolean;
  game_id: string | null;
  status: string;
  created_at: Date;
  expires_at: Date;
  rematch_requested_by: string | null;
}

@Injectable()
export class RawRoomRepository implements IRoomRepository {
  constructor(private readonly prisma: PrismaService) {}

  public async findById(id: RoomId): Promise<Room | null> {
    const rows = await this.prisma.$queryRaw<RoomRow[]>(Prisma.sql`
      SELECT
        id,
        code,
        creator_id,
        creator_color,
        white_player_id,
        black_player_id,
        observers,
        time_control_minutes,
        time_control_increment_seconds,
        allow_observers,
        game_id,
        status,
        created_at,
        expires_at,
        rematch_requested_by
      FROM rooms
      WHERE id = ${id.value}
    `);
    return rows[0] ? this.toDomain(rows[0]) : null;
  }

  public async findByCode(code: RoomCode): Promise<Room | null> {
    const rows = await this.prisma.$queryRaw<RoomRow[]>(Prisma.sql`
      SELECT
        id,
        code,
        creator_id,
        creator_color,
        white_player_id,
        black_player_id,
        observers,
        time_control_minutes,
        time_control_increment_seconds,
        allow_observers,
        game_id,
        status,
        created_at,
        expires_at,
        rematch_requested_by
      FROM rooms
      WHERE code = ${code.code}
    `);
    return rows[0] ? this.toDomain(rows[0]) : null;
  }

  public async hasWaitingRoom(userId: UserId): Promise<boolean> {
    const rows = await this.prisma.$queryRaw<{ found: boolean }[]>(Prisma.sql`
      SELECT EXISTS(
        SELECT 1 FROM rooms
        WHERE creator_id = ${userId.value} AND status = 'waiting' AND expires_at > ${new Date()}
      ) AS found
    `);
    return rows[0]?.found ?? false;
  }

  public async hasActiveGame(userId: UserId): Promise<boolean> {
    const rows = await this.prisma.$queryRaw<{ found: boolean }[]>(Prisma.sql`
      SELECT EXISTS(
        SELECT 1 FROM games
        WHERE status = 'in_progress'
          AND (white_player_id = ${userId.value} OR black_player_id = ${userId.value})
      ) AS found
    `);
    return rows[0]?.found ?? false;
  }

  public async closeWaitingRooms(userId: UserId, now: Date): Promise<void> {
    await this.prisma.$executeRaw(Prisma.sql`
      UPDATE rooms
      SET status = 'closed', expires_at = ${now}
      WHERE creator_id = ${userId.value} AND status = 'waiting'
    `);
  }

  public async save(room: Room): Promise<void> {
    await this.prisma.$executeRaw(Prisma.sql`
      INSERT INTO rooms (
        id,
        code,
        creator_id,
        creator_color,
        white_player_id,
        black_player_id,
        observers,
        time_control_minutes,
        time_control_increment_seconds,
        allow_observers,
        game_id,
        status,
        created_at,
        expires_at,
        rematch_requested_by
      ) VALUES (
        ${room.id},
        ${room.code},
        ${room.creatorId.value},
        ${room.creatorColor},
        ${room.whitePlayerId?.value ?? null},
        ${room.blackPlayerId?.value ?? null},
        ${room.observers.map((observer) => observer.value)},
        ${room.timeControl?.minutes ?? null},
        ${room.timeControl?.incrementSeconds ?? null},
        ${room.allowObservers},
        ${room.gameId?.value ?? null},
        ${room.status},
        ${room.createdAt},
        ${room.expiresAt},
        ${room.rematchRequestedBy?.value ?? null}
      )
      ON CONFLICT (id) DO UPDATE SET
        code = EXCLUDED.code,
        creator_id = EXCLUDED.creator_id,
        creator_color = EXCLUDED.creator_color,
        white_player_id = EXCLUDED.white_player_id,
        black_player_id = EXCLUDED.black_player_id,
        observers = EXCLUDED.observers,
        time_control_minutes = EXCLUDED.time_control_minutes,
        time_control_increment_seconds = EXCLUDED.time_control_increment_seconds,
        allow_observers = EXCLUDED.allow_observers,
        game_id = EXCLUDED.game_id,
        status = EXCLUDED.status,
        created_at = EXCLUDED.created_at,
        expires_at = EXCLUDED.expires_at,
        rematch_requested_by = EXCLUDED.rematch_requested_by
    `);
  }

  public async delete(id: RoomId): Promise<void> {
    await this.prisma.$executeRaw(Prisma.sql`
      DELETE FROM rooms WHERE id = ${id.value}
    `);
  }

  private toDomain(record: RoomRow): Room {
    const timeControl =
      record.time_control_minutes !== null && record.time_control_increment_seconds !== null
        ? {
            minutes: record.time_control_minutes,
            incrementSeconds: record.time_control_increment_seconds,
          }
        : undefined;

    return Room.restore(RoomId.create(record.id), {
      code: RoomCode.create(record.code),
      creatorId: UserId.create(record.creator_id),
      creatorColor: record.creator_color as Color,
      whitePlayerId: record.white_player_id ? UserId.create(record.white_player_id) : undefined,
      blackPlayerId: record.black_player_id ? UserId.create(record.black_player_id) : undefined,
      observers: record.observers.map((observer) => UserId.create(observer)),
      timeControl,
      allowObservers: record.allow_observers,
      gameId: record.game_id ? GameId.create(record.game_id) : undefined,
      status: record.status as RoomStatus,
      createdAt: record.created_at,
      expiresAt: record.expires_at,
      rematchRequestedBy: record.rematch_requested_by
        ? UserId.create(record.rematch_requested_by)
        : undefined,
    });
  }
}
