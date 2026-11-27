import { RoomDto } from '@chess/shared';

import { Room } from '@/room/domain';

export class RoomPresenter {
  public static toDto(room: Room): RoomDto {
    return {
      id: room.id,
      code: room.code,
      creatorId: room.creatorId.value,
      creatorColor: room.creatorColor,
      whitePlayerId: room.whitePlayerId?.value,
      blackPlayerId: room.blackPlayerId?.value,
      observers: room.observers.map((observer) => observer.value),
      timeControl: room.timeControl,
      rated: room.rated,
      allowObservers: room.allowObservers,
      gameId: room.gameId?.value,
      status: room.status,
      createdAt: room.createdAt,
      expiresAt: room.expiresAt,
    };
  }
}
