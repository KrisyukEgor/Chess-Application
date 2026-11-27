import { RoomStatus } from '@chess/shared';

import { UserId } from '@/auth/domain';
import { GameId } from '@/game/domain';
import {
  PlayerJoinedRoomEvent,
  PlayerLeftRoomEvent,
  RoomCreatedEvent,
  RoomGameStartedEvent,
} from '@/room/domain/events';
import { RoomId } from '@/room/domain/value-objects';
import { AggregateRoot } from '@/shared/domain';

export interface RoomProps {
  name: string;
  hostId: UserId;
  guestId?: UserId;
  gameId?: GameId;
  status: RoomStatus;
  createdAt: Date;
}

export class Room extends AggregateRoot<RoomProps, string> {
  private constructor(id: RoomId, props: RoomProps) {
    super(id.value, props);
  }

  public static create(id: RoomId, hostId: UserId, name: string): Room {
    if (!name || name.trim().length === 0) {
      throw new Error('Room name cannot be empty');
    }

    const room = new Room(id, {
      name: name.trim(),
      hostId,
      status: 'waiting',
      createdAt: new Date(),
    });

    room.addDomainEvent(new RoomCreatedEvent(room.id, hostId.value));
    return room;
  }

  public static restore(id: RoomId, props: RoomProps): Room {
    return new Room(id, props);
  }

  get name(): string {
    return this.props.name;
  }

  get hostId(): UserId {
    return this.props.hostId;
  }

  get guestId(): UserId | undefined {
    return this.props.guestId;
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

  get isFull(): boolean {
    return Boolean(this.props.guestId);
  }

  public join(guestId: UserId): void {
    if (this.props.status !== 'waiting') {
      throw new Error(`Cannot join room in "${this.props.status}" status`);
    }
    if (this.props.guestId) {
      throw new Error('Room is already full');
    }
    if (this.props.hostId.equals(guestId)) {
      throw new Error('Host cannot join as guest');
    }

    this.props.guestId = guestId;
    this.addDomainEvent(new PlayerJoinedRoomEvent(this.id, guestId.value));
  }

  public leave(userId: UserId): void {
    const isHost = this.props.hostId.equals(userId);
    const isGuest = this.props.guestId ? this.props.guestId.equals(userId) : false;

    if (!isHost && !isGuest) {
      throw new Error('User is not part of this room');
    }

    if (isHost) {
      this.props.status = 'closed';
    } else {
      this.props.guestId = undefined;
      if (this.props.status === 'in_game') {
        this.props.status = 'waiting';
      }
    }

    this.addDomainEvent(new PlayerLeftRoomEvent(this.id, userId.value));
  }

  public startGame(gameId: GameId): void {
    if (this.props.status !== 'waiting') {
      throw new Error('Game can only be started when room is waiting');
    }
    if (!this.props.guestId) {
      throw new Error('Cannot start game without a guest');
    }

    this.props.gameId = gameId;
    this.props.status = 'in_game';
    this.addDomainEvent(new RoomGameStartedEvent(this.id, gameId.value));
  }

  public close(): void {
    this.props.status = 'closed';
  }
}
