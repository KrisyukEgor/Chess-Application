import { RoomRole } from '@chess/shared';
import {
  BadRequestException,
  ForbiddenException,
  Inject,
  Injectable,
  NotFoundException,
  Optional,
} from '@nestjs/common';

import { UserId } from '@/auth/domain';
import { GameId } from '@/game/domain';
import {
  GAME_CLIENT,
  IGameClient,
  ROOM_REPOSITORY,
} from '@/room/application';
import {
  IRoomRepository,
  Room,
  RoomCode,
  RoomCreationOptions,
  RoomId,
} from '@/room/domain';
import {
  RematchAcceptedEvent,
  RematchRequestedEvent,
  RoomGameStartedEvent,
} from '@/room/domain/events';
import {
  EVENT_BUS,
  IEventBus,
  ISettingsProvider,
  SETTINGS_PROVIDER,
} from '@/shared/application';

export interface JoinRoomResult {
  room: Room;
  gameId?: string;
}

@Injectable()
export class RoomService {
  constructor(
    @Inject(ROOM_REPOSITORY)
    private readonly roomRepository: IRoomRepository,
    @Inject(GAME_CLIENT)
    private readonly gameClient: IGameClient,
    @Inject(EVENT_BUS)
    private readonly eventBus: IEventBus,
    @Optional() @Inject(SETTINGS_PROVIDER) private readonly settings?: ISettingsProvider,
  ) {}

  public async createRoom(userIdStr: string, options: RoomCreationOptions): Promise<Room> {
    const userId = UserId.create(userIdStr);
    if (await this.roomRepository.hasWaitingRoom(userId)) {
      throw new BadRequestException('Only one waiting room is allowed');
    }
    if (await this.roomRepository.hasActiveGame(userId)) {
      throw new BadRequestException('User already has an active game');
    }

    const ttlMinutes = this.settings ? await this.settings.get('roomTtlMinutes') : undefined;
    const maxObservers = this.settings ? await this.settings.get('maxObservers') : undefined;
    const room = this.runDomain(() =>
      Room.create(RoomId.generate(), userId, {
        ...options,
        ...(ttlMinutes ? { ttlMs: ttlMinutes * 60_000 } : {}),
        ...(maxObservers !== undefined ? { maxObservers } : {}),
      }),
    );
    await this.persist(room);
    return room;
  }

  public async getRoom(idStr: string): Promise<Room> {
    const roomId = RoomId.create(idStr);
    const room = await this.roomRepository.findById(roomId);
    if (!room) {
      throw new NotFoundException(`Room with ID "${idStr}" not found`);
    }
    return this.refreshExpired(room);
  }

  public async getRoomByCode(codeStr: string): Promise<Room> {
    const code = this.runDomain(() => RoomCode.create(codeStr));
    const room = await this.roomRepository.findByCode(code);
    if (!room) {
      throw new NotFoundException(`Room with code "${codeStr}" not found`);
    }
    return this.refreshExpired(room);
  }

  public async joinRoom(
    identifier: string,
    userIdStr: string,
    role: RoomRole,
  ): Promise<JoinRoomResult> {
    const room = await this.findRoom(identifier);
    const userId = UserId.create(userIdStr);

    if (await this.roomRepository.hasActiveGame(userId)) {
      throw new BadRequestException('User already has an active game');
    }

    if (role === 'observer' && this.settings) {
      const limit = await this.settings.get('maxObservers');
      if (room.observers.length >= limit) {
        throw new BadRequestException('Room is full');
      }
    }

    this.runDomain(() => room.occupySeat(userId, role));

    let gameId: string | undefined;
    if (room.status === 'waiting' && room.hasBothPlayers) {
      gameId = await this.startGame(room);
    }

    await this.persist(room);
    if (gameId) {
      await this.roomRepository.closeWaitingRooms(userId, new Date());
    }
    return { room, gameId };
  }

  public async leaveRoom(identifier: string, userIdStr: string): Promise<Room> {
    const room = await this.findRoom(identifier);
    this.runDomain(() => room.leave(UserId.create(userIdStr)));
    await this.persist(room);
    return room;
  }

  public async cancelRoom(identifier: string, userIdStr: string): Promise<Room> {
    const room = await this.findRoom(identifier);
    if (!room.creatorId.equals(UserId.create(userIdStr))) {
      throw new ForbiddenException('Only the room creator can cancel the room');
    }
    this.runDomain(() => room.cancel());
    await this.persist(room);
    return room;
  }

  public async requestRematch(identifier: string, userIdStr: string): Promise<Room> {
    const room = await this.findRoom(identifier);
    if (!room.gameId || !(await this.gameClient.isGameFinished(room.gameId.value))) {
      throw new BadRequestException('Rematch requires a finished game');
    }
    this.runDomain(() => room.requestRematch(UserId.create(userIdStr)));
    await this.persist(room);
    const opponentId =
      room.whitePlayerId?.value === userIdStr
        ? room.blackPlayerId?.value
        : room.whitePlayerId?.value;
    if (opponentId) {
      await this.eventBus.publish(
        new RematchRequestedEvent(room.id, userIdStr, opponentId),
      );
    }
    return room;
  }

  public async acceptRematch(
    identifier: string,
    userIdStr: string,
  ): Promise<{ room: Room; gameId: string }> {
    const room = await this.findRoom(identifier);
    const { white, black } = this.runDomain(() =>
      room.acceptRematch(UserId.create(userIdStr)),
    );
    const { gameId } = await this.gameClient.createGameWithPlayers(
      white.value,
      black.value,
      {
        timeControl: room.timeControl,
      },
    );
    const requesterId = room.rematchRequestedBy?.value;
    this.runDomain(() => room.startRematch(GameId.create(gameId), white, black));
    await this.persist(room);
    if (requesterId) {
      await this.eventBus.publish(new RematchAcceptedEvent(room.id, requesterId, gameId));
    }
    return { room, gameId };
  }

  private async findRoom(identifier: string): Promise<Room> {
    try {
      return await this.getRoom(identifier);
    } catch {
      return this.getRoomByCode(identifier);
    }
  }

  private async startGame(room: Room): Promise<string> {
    const white = room.whitePlayerId;
    const black = room.blackPlayerId;
    if (!white || !black) {
      throw new BadRequestException('Cannot start game without both players');
    }

    const { gameId } = await this.gameClient.createGameWithPlayers(
      white.value,
      black.value,
      { timeControl: room.timeControl },
    );
    room.startGame(GameId.create(gameId));
    await this.eventBus.publish(
      new RoomGameStartedEvent(gameId, white.value, black.value),
    );
    return gameId;
  }

  private async refreshExpired(room: Room): Promise<Room> {
    const statusBefore = room.status;
    room.closeIfExpired(new Date());
    if (room.status !== statusBefore) {
      await this.persist(room);
    }
    return room;
  }

  private async persist(room: Room): Promise<void> {
    await this.roomRepository.save(room);
    await this.eventBus.publishAll(room.domainEvents);
    room.clearEvents();
  }

  private runDomain<T>(action: () => T): T {
    try {
      return action();
    } catch (error) {
      if (
        error instanceof BadRequestException ||
        error instanceof ForbiddenException ||
        error instanceof NotFoundException
      ) {
        throw error;
      }
      throw new BadRequestException(
        error instanceof Error ? error.message : 'Invalid room action',
      );
    }
  }
}
