import { Color, RoomRole, RoomStatus, TimeControlDto } from '@chess/shared';

import { UserId } from '@/auth/domain';
import { GameId } from '@/game/domain';
import {
  MAX_INCREMENT_SECONDS,
  MAX_OBSERVERS,
  MAX_TIME_CONTROL_MINUTES,
  MIN_TIME_CONTROL_MINUTES,
  ROOM_TTL_MS,
} from '@/room/domain/constants';
import {
  PlayerJoinedRoomEvent,
  PlayerLeftRoomEvent,
  RoomCreatedEvent,
  RoomGameStartedEvent,
} from '@/room/domain/events';
import { RoomCode, RoomId } from '@/room/domain/value-objects';
import { AggregateRoot } from '@/shared/domain';

export interface RoomCreationOptions {
  creatorColor: Color;
  timeControl?: TimeControlDto;
  allowObservers: boolean;
  ttlMs?: number;
  maxObservers?: number;
}

export interface RoomProps extends RoomCreationOptions {
  code: RoomCode;
  creatorId: UserId;
  whitePlayerId?: UserId;
  blackPlayerId?: UserId;
  observers: UserId[];
  gameId?: GameId;
  status: RoomStatus;
  createdAt: Date;
  expiresAt: Date;
  rematchRequestedBy?: UserId;
}

export class Room extends AggregateRoot<RoomProps, string> {
  private constructor(id: RoomId, props: RoomProps) {
    super(id.value, props);
  }

  public static create(
    id: RoomId,
    creatorId: UserId,
    options: RoomCreationOptions,
    now: Date = new Date(),
  ): Room {
    Room.validateTimeControl(options.timeControl);

    const code = RoomCode.generate();
    const creatorIsWhite = options.creatorColor === 'w';
    const room = new Room(id, {
      ...options,
      code,
      creatorId,
      whitePlayerId: creatorIsWhite ? creatorId : undefined,
      blackPlayerId: creatorIsWhite ? undefined : creatorId,
      observers: [],
      status: 'waiting',
      createdAt: now,
      expiresAt: new Date(now.getTime() + (options.ttlMs ?? ROOM_TTL_MS)),
    });

    room.addDomainEvent(new RoomCreatedEvent(room.id, creatorId.value));
    return room;
  }

  public static restore(id: RoomId, props: RoomProps): Room {
    return new Room(id, props);
  }

  private static validateTimeControl(timeControl?: TimeControlDto): void {
    if (!timeControl) {
      return;
    }
    if (
      timeControl.minutes < MIN_TIME_CONTROL_MINUTES ||
      timeControl.minutes > MAX_TIME_CONTROL_MINUTES ||
      timeControl.incrementSeconds < 0 ||
      timeControl.incrementSeconds > MAX_INCREMENT_SECONDS
    ) {
      throw new Error('Invalid time control');
    }
  }

  get code(): string {
    return this.props.code.code;
  }

  get creatorId(): UserId {
    return this.props.creatorId;
  }

  get creatorColor(): Color {
    return this.props.creatorColor;
  }

  get whitePlayerId(): UserId | undefined {
    return this.props.whitePlayerId;
  }

  get blackPlayerId(): UserId | undefined {
    return this.props.blackPlayerId;
  }

  get observers(): UserId[] {
    return [...this.props.observers];
  }

  get timeControl(): TimeControlDto | undefined {
    return this.props.timeControl ? { ...this.props.timeControl } : undefined;
  }

  get allowObservers(): boolean {
    return this.props.allowObservers;
  }

  get gameId(): GameId | undefined {
    return this.props.gameId;
  }

  get status(): RoomStatus {
    return this.props.status;
  }

  get createdAt(): Date {
    return this.props.createdAt;
  }

  get expiresAt(): Date {
    return this.props.expiresAt;
  }

  get rematchRequestedBy(): UserId | undefined {
    return this.props.rematchRequestedBy;
  }

  get hasBothPlayers(): boolean {
    return Boolean(this.props.whitePlayerId && this.props.blackPlayerId);
  }

  public occupySeat(userId: UserId, role: RoomRole): void {
    if (this.props.status !== 'waiting') {
      throw new Error(`Cannot join room in "${this.props.status}" status`);
    }
    if (this.isParticipant(userId)) {
      throw new Error('User is already in this room');
    }

    if (role === 'observer') {
      if (!this.props.allowObservers) {
        throw new Error('Observers are not allowed in this room');
      }
      if (this.props.observers.length >= (this.props.maxObservers ?? MAX_OBSERVERS)) {
        throw new Error('Room observer limit reached');
      }
      this.props.observers.push(userId);
      return;
    }

    if (role === 'white') {
      if (this.props.whitePlayerId) {
        throw new Error('White seat is already taken');
      }
      this.props.whitePlayerId = userId;
    } else {
      if (this.props.blackPlayerId) {
        throw new Error('Black seat is already taken');
      }
      this.props.blackPlayerId = userId;
    }

    this.addDomainEvent(new PlayerJoinedRoomEvent(this.id, userId.value));
  }

  public startGame(gameId: GameId): void {
    if (this.props.status !== 'waiting') {
      throw new Error('Game can only be started when room is waiting');
    }
    if (!this.hasBothPlayers) {
      throw new Error('Cannot start game without both players');
    }

    this.props.gameId = gameId;
    this.props.status = 'in_game';
    this.addDomainEvent(new RoomGameStartedEvent(this.id, gameId.value));
  }

  public leave(userId: UserId): void {
    const observerIndex = this.props.observers.findIndex((item) => item.equals(userId));
    if (observerIndex >= 0) {
      this.props.observers.splice(observerIndex, 1);
      this.addDomainEvent(new PlayerLeftRoomEvent(this.id, userId.value));
      return;
    }

    if (!this.isSeatHolder(userId)) {
      throw new Error('User is not part of this room');
    }

    if (this.props.status === 'waiting') {
      if (this.props.whitePlayerId?.equals(userId)) {
        this.props.whitePlayerId = undefined;
      } else {
        this.props.blackPlayerId = undefined;
      }
    }

    this.addDomainEvent(new PlayerLeftRoomEvent(this.id, userId.value));
  }

  public cancel(): void {
    if (this.props.status !== 'waiting') {
      throw new Error('Only a waiting room can be cancelled');
    }
    this.props.status = 'closed';
  }

  public closeIfExpired(now: Date): void {
    if (this.props.status === 'waiting' && now.getTime() >= this.props.expiresAt.getTime()) {
      this.props.status = 'closed';
    }
  }

  public requestRematch(userId: UserId): void {
    if (this.props.status !== 'in_game' || !this.gameId) {
      throw new Error('Rematch is only available after a game starts');
    }
    if (!this.isSeatHolder(userId)) {
      throw new Error('User is not a player in this room');
    }
    this.props.rematchRequestedBy = userId;
  }

  public acceptRematch(userId: UserId): { white: UserId; black: UserId } {
    const requester = this.props.rematchRequestedBy;
    if (!requester || requester.equals(userId)) {
      throw new Error('Rematch was not requested by the other player');
    }
    if (!this.isSeatHolder(userId)) {
      throw new Error('User is not a player in this room');
    }
    if (!this.props.whitePlayerId || !this.props.blackPlayerId) {
      throw new Error('Cannot start rematch without both players');
    }

    this.props.rematchRequestedBy = undefined;
    return { white: this.props.blackPlayerId, black: this.props.whitePlayerId };
  }

  public startRematch(gameId: GameId, white: UserId, black: UserId): void {
    this.props.whitePlayerId = white;
    this.props.blackPlayerId = black;
    this.props.gameId = gameId;
    this.props.status = 'in_game';
    this.props.rematchRequestedBy = undefined;
    this.addDomainEvent(new RoomGameStartedEvent(this.id, gameId.value));
  }

  private isSeatHolder(userId: UserId): boolean {
    return Boolean(
      this.props.whitePlayerId?.equals(userId) || this.props.blackPlayerId?.equals(userId),
    );
  }

  private isParticipant(userId: UserId): boolean {
    return this.isSeatHolder(userId) || this.props.observers.some((item) => item.equals(userId));
  }
}
