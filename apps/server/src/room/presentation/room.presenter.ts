import { RoomDto } from '@chess/shared';

import { Room } from '@/room/domain';

export class RoomPresenter {
  public static toDto(room: Room): RoomDto {
    return {
      id: room.id,
      name: room.name,
      hostId: room.hostId.value,
      guestId: room.guestId?.value,
      gameId: room.gameId?.value,
      status: room.status,
      createdAt: room['props'].createdAt,
    };
  }
}

