import { DomainEvent } from '@/shared/domain';

export class RoomCreatedEvent extends DomainEvent {
  constructor(
    aggregateId: string,
    public readonly hostId: string,
  ) {
    super(aggregateId);
  }
}

export class PlayerJoinedRoomEvent extends DomainEvent {
  constructor(
    aggregateId: string,
    public readonly guestId: string,
  ) {
    super(aggregateId);
  }
}

export class PlayerLeftRoomEvent extends DomainEvent {
  constructor(
    aggregateId: string,
    public readonly userId: string,
  ) {
    super(aggregateId);
  }
}

export class RoomGameStartedEvent extends DomainEvent {
  constructor(
    aggregateId: string,
    public readonly gameId: string,
    public readonly whitePlayerId?: string,
    public readonly blackPlayerId?: string,
  ) {
    super(aggregateId);
  }
}

export class RematchRequestedEvent extends DomainEvent {
  constructor(
    aggregateId: string,
    public readonly requesterId: string,
    public readonly opponentId: string,
  ) {
    super(aggregateId);
  }
}

export class RematchAcceptedEvent extends DomainEvent {
  constructor(
    aggregateId: string,
    public readonly requesterId: string,
    public readonly gameId: string,
  ) {
    super(aggregateId);
  }
}
