import type { Color, FriendInvitationStatus, TimeControlDto } from '@chess/shared';

const INVITATION_TTL_MS = 5 * 60 * 1000;

export interface FriendInvitationProps {
  inviterId: string;
  inviteeId: string;
  color: Color;
  timeControlMinutes?: number;
  timeControlIncrementSeconds?: number;
  status: FriendInvitationStatus;
  createdAt: Date;
  expiresAt: Date;
}

export class FriendInvitation {
  private constructor(
    public readonly id: string,
    private readonly props: FriendInvitationProps,
  ) {}

  public static create(
    id: string,
    inviterId: string,
    inviteeId: string,
    color: Color,
    timeControl?: TimeControlDto,
    now: Date = new Date(),
  ): FriendInvitation {
    if (inviterId === inviteeId) {
      throw new Error('Cannot invite yourself');
    }
    return new FriendInvitation(id, {
      inviterId,
      inviteeId,
      color,
      ...(timeControl
        ? {
            timeControlMinutes: timeControl.minutes,
            timeControlIncrementSeconds: timeControl.incrementSeconds,
          }
        : {}),
      status: 'pending',
      createdAt: now,
      expiresAt: new Date(now.getTime() + INVITATION_TTL_MS),
    });
  }

  public static restore(id: string, props: FriendInvitationProps): FriendInvitation {
    return new FriendInvitation(id, props);
  }

  get inviterId(): string {
    return this.props.inviterId;
  }

  get inviteeId(): string {
    return this.props.inviteeId;
  }

  get color(): Color {
    return this.props.color;
  }

  get timeControl(): TimeControlDto | undefined {
    return this.props.timeControlMinutes === undefined
      ? undefined
      : {
          minutes: this.props.timeControlMinutes,
          incrementSeconds: this.props.timeControlIncrementSeconds ?? 0,
        };
  }

  get status(): FriendInvitationStatus {
    return this.props.status;
  }

  get createdAt(): Date {
    return this.props.createdAt;
  }

  get expiresAt(): Date {
    return this.props.expiresAt;
  }

  public isExpired(now: Date = new Date()): boolean {
    return now >= this.props.expiresAt;
  }

  public accept(userId: string, now: Date = new Date()): void {
    this.ensurePending(now);
    if (userId !== this.props.inviteeId) {
      throw new Error('Only the invitee can accept an invitation');
    }
    this.props.status = 'accepted';
  }

  public cancel(userId: string, now: Date = new Date()): void {
    this.ensurePending(now);
    if (userId !== this.props.inviterId) {
      throw new Error('Only the inviter can cancel an invitation');
    }
    this.props.status = 'cancelled';
  }

  public decline(userId: string, now: Date = new Date()): void {
    this.ensurePending(now);
    if (userId !== this.props.inviteeId) {
      throw new Error('Only the invitee can decline an invitation');
    }
    this.props.status = 'declined';
  }

  private ensurePending(now: Date): void {
    if (this.isExpired(now)) {
      throw new Error('Invitation has expired');
    }
    if (this.props.status !== 'pending') {
      throw new Error('Invitation is not pending');
    }
  }
}
