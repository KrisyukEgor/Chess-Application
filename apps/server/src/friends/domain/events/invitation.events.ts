import { DomainEvent } from '@/shared/domain';

export class InvitationSentEvent extends DomainEvent {
  constructor(
    aggregateId: string,
    public readonly inviterId: string,
    public readonly inviteeId: string,
    public readonly inviterName: string,
  ) {
    super(aggregateId);
  }
}

export class InvitationAcceptedEvent extends DomainEvent {
  constructor(
    aggregateId: string,
    public readonly inviterId: string,
    public readonly inviteeId: string,
    public readonly inviteeName: string,
    public readonly roomCode: string,
  ) {
    super(aggregateId);
  }
}
