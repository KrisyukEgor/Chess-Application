import { Room } from './aggregate-roots/room.aggregate';
import { RoomCode, RoomId } from './value-objects';

export interface IRoomRepository {
  findById(id: RoomId): Promise<Room | null>;
  findByCode(code: RoomCode): Promise<Room | null>;
  save(room: Room): Promise<void>;
  delete(id: RoomId): Promise<void>;
}
