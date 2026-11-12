import { Room } from './aggregate-roots/room.aggregate';
import { RoomId } from './value-objects';

export interface IRoomRepository {
  findById(id: RoomId): Promise<Room | null>;
  findAllWaiting(): Promise<Room[]>;
  save(room: Room): Promise<void>;
  delete(id: RoomId): Promise<void>;
}

