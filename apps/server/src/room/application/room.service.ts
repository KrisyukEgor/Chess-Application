import {
  BadRequestException,
  Inject,
  Injectable,
  NotFoundException,
} from '@nestjs/common';

import { UserId } from '@/auth/domain/value-objects/user-id.vo';
import { GameId } from '@/game/domain/value-objects';
import { GAME_CLIENT, ROOM_REPOSITORY } from '@/room/application/constants';
import { IGameClient } from '@/room/application/game-client.interface';
import { IRoomRepository, Room, RoomId } from '@/room/domain';
import { EVENT_BUS, IEventBus } from '@/shared/application';

@Injectable()
export class RoomService {
  constructor(
    @Inject(ROOM_REPOSITORY)
    private readonly roomRepository: IRoomRepository,
    @Inject(GAME_CLIENT)
    private readonly gameClient: IGameClient,
    @Inject(EVENT_BUS)
    private readonly eventBus: IEventBus,
  ) { }

  public async createRoom(hostIdStr: string, name: string): Promise<Room> {
    const roomId = RoomId.generate();
    const hostId = UserId.create(hostIdStr);
    const room = Room.create(roomId, hostId, name);

    await this.roomRepository.save(room);
    await this.eventBus.publishAll(room.domainEvents);
    room.clearEvents();

    return room;
  }

  public async getWaitingRooms(): Promise<Room[]> {
    return this.roomRepository.findAllWaiting();
  }

  public async getRoom(roomIdStr: string): Promise<Room> {
    const roomId = RoomId.create(roomIdStr);
    const room = await this.roomRepository.findById(roomId);
    if (!room) {
      throw new NotFoundException(`Room with ID "${roomIdStr}" not found`);
    }
    return room;
  }

  public async joinRoom(roomIdStr: string, guestIdStr: string): Promise<Room> {
    const room = await this.getRoom(roomIdStr);
    const guestId = UserId.create(guestIdStr);

    room.join(guestId);
    await this.roomRepository.save(room);
    await this.eventBus.publishAll(room.domainEvents);
    room.clearEvents();
    return room;
  }

  public async leaveRoom(roomIdStr: string, userIdStr: string): Promise<Room> {
    const room = await this.getRoom(roomIdStr);
    const userId = UserId.create(userIdStr);

    room.leave(userId);
    await this.roomRepository.save(room);
    await this.eventBus.publishAll(room.domainEvents);
    room.clearEvents();
    return room;
  }

  public async startGame(roomIdStr: string, hostIdStr: string): Promise<{ room: Room; gameId: string }> {
    const room = await this.getRoom(roomIdStr);
    const hostId = UserId.create(hostIdStr);

    if (!room.hostId.equals(hostId)) {
      throw new BadRequestException('Only the room host can start the game');
    }
    if (!room.guestId) {
      throw new BadRequestException('Cannot start game without a guest');
    }

    const { gameId } = await this.gameClient.createGameWithPlayers(
      room.hostId.value,
      room.guestId.value,
    );

    const gameIdVo = GameId.create(gameId);
    room.startGame(gameIdVo);
    await this.roomRepository.save(room);
    await this.eventBus.publishAll(room.domainEvents);
    room.clearEvents();

    return { room, gameId };
  }
}
