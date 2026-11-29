import { Color, Reason, Winner } from '@chess/shared';

import { Move } from '@/game/domain/value-objects';
import { DomainEvent } from '@/shared/domain';


export class MoveMadeEvent extends DomainEvent {
  constructor(
    aggregateId: string,
    public readonly move: Move,
    public readonly fen: string,
    public readonly nextTurn: Color,
  ) {
    super(aggregateId);
  }
}

export class GameFinishedEvent extends DomainEvent {
  constructor(
    aggregateId: string,
    public readonly winner: Winner,
    public readonly reason: Reason,
  ) {
    super(aggregateId);
  }
}

export class DrawOfferedEvent extends DomainEvent {
  constructor(
    aggregateId: string,
    public readonly opponentId: string,
  ) {
    super(aggregateId);
  }
}

export class TakebackRequestedEvent extends DomainEvent {
  constructor(
    aggregateId: string,
    public readonly opponentId: string,
  ) {
    super(aggregateId);
  }
}
