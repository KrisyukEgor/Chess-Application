import { Room, RoomId, IRoomRepository } from '@/room/domain';

export class InMemoryRoomRepository implements IRoomRepository {
  private readonly rooms = new Map<string, Room>();

  public async findById(id: RoomId): Promise<Room | null> {
    const room = this.rooms.get(id.value);
    return room ?? null;
  }

  public async findAllWaiting(): Promise<Room[]> {
    return Array.from(this.rooms.values()).filter((room) => room.status === 'waiting');
  }

  public async save(room: Room): Promise<void> {
    this.rooms.set(room.id, room);
  }

  public async delete(id: RoomId): Promise<void> {
    this.rooms.delete(id.value);
  }
}

