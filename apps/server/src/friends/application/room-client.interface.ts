import type { CreateRoomDto, RoomRole } from '@chess/shared';

export interface RoomRef {
  id: string;
  code: string;
}

export interface IRoomClient {
  createRoom(creatorId: string, options: CreateRoomDto): Promise<RoomRef>;
  joinRoom(roomId: string, userId: string, role: RoomRole): Promise<void>;
}
