import { UserId } from '@/auth/domain';

import { Room } from './aggregate-roots/room.aggregate';
import { RoomCode, RoomId } from './value-objects';

export interface IRoomRepository {
  findById(id: RoomId): Promise<Room | null>;
  findByCode(code: RoomCode): Promise<Room | null>;
  hasWaitingRoom(userId: UserId): Promise<boolean>;
  hasActiveGame(userId: UserId): Promise<boolean>;
  closeWaitingRooms(userId: UserId, now: Date): Promise<void>;
  save(room: Room): Promise<void>;
  delete(id: RoomId): Promise<void>;
}
