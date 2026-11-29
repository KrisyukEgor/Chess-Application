import { DomainEvent } from '@/shared/domain';

export class UserBlockedEvent extends DomainEvent {
  constructor(
    aggregateId: string,
    public readonly reason: string,
  ) {
    super(aggregateId);
  }
}

export class UserUnblockedEvent extends DomainEvent {
  constructor(
    aggregateId: string,
    public readonly reason: string,
  ) {
    super(aggregateId);
  }
}

export class AdminGameTerminatedEvent extends DomainEvent {
  constructor(
    aggregateId: string,
    public readonly opponentId: string,
  ) {
    super(aggregateId);
  }
}
