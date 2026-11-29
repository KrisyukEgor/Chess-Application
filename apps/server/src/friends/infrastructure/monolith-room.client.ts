import type { CreateRoomDto, RoomRole } from '@chess/shared';
import { Injectable } from '@nestjs/common';

import type { IRoomClient, RoomRef } from '@/friends/application';
import { RoomService } from '@/room';

@Injectable()
export class MonolithRoomClient implements IRoomClient {
  constructor(private readonly rooms: RoomService) {}

  public async createRoom(userId: string, options: CreateRoomDto): Promise<RoomRef> {
    const room = await this.rooms.createRoom(userId, options);
    return { id: room.id, code: room.code };
  }

  public async joinRoom(roomId: string, userId: string, role: RoomRole): Promise<void> {
    await this.rooms.joinRoom(roomId, userId, role);
  }
}
