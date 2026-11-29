import { DomainEvent } from '@/shared/domain';

export class FriendRequestSentEvent extends DomainEvent {
  constructor(
    aggregateId: string,
    public readonly requesterId: string,
    public readonly addresseeId: string,
    public readonly requesterName: string,
  ) {
    super(aggregateId);
  }
}

export class FriendRequestAcceptedEvent extends DomainEvent {
  constructor(
    aggregateId: string,
    public readonly requesterId: string,
    public readonly acceptorId: string,
    public readonly acceptorName: string,
  ) {
    super(aggregateId);
  }
}
