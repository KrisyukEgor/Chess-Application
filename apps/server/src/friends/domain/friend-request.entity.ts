import type { FriendRequestStatus } from '@chess/shared';

export interface FriendRequestProps {
  requesterId: string;
  addresseeId: string;
  status: FriendRequestStatus;
  createdAt: Date;
  respondedAt?: Date;
}

export class FriendRequest {
  private constructor(
    public readonly id: string,
    private readonly props: FriendRequestProps,
  ) {}

  public static create(id: string, requesterId: string, addresseeId: string): FriendRequest {
    if (requesterId === addresseeId) {
      throw new Error('Cannot send a friend request to yourself');
    }
    return new FriendRequest(id, {
      requesterId,
      addresseeId,
      status: 'pending',
      createdAt: new Date(),
    });
  }

  public static restore(id: string, props: FriendRequestProps): FriendRequest {
    return new FriendRequest(id, props);
  }

  get requesterId(): string {
    return this.props.requesterId;
  }

  get addresseeId(): string {
    return this.props.addresseeId;
  }

  get status(): FriendRequestStatus {
    return this.props.status;
  }

  get createdAt(): Date {
    return this.props.createdAt;
  }

  get respondedAt(): Date | undefined {
    return this.props.respondedAt;
  }

  public accept(userId: string): void {
    this.ensurePending();
    if (userId !== this.props.addresseeId) {
      throw new Error('Only the addressee can accept a friend request');
    }
    this.props.status = 'accepted';
    this.props.respondedAt = new Date();
  }

  public decline(userId: string): void {
    this.ensurePending();
    if (userId !== this.props.addresseeId) {
      throw new Error('Only the addressee can decline a friend request');
    }
    this.props.status = 'declined';
    this.props.respondedAt = new Date();
  }

  public cancel(userId: string): void {
    this.ensurePending();
    if (userId !== this.props.requesterId) {
      throw new Error('Only the requester can cancel a friend request');
    }
    this.props.status = 'cancelled';
    this.props.respondedAt = new Date();
  }

  private ensurePending(): void {
    if (this.props.status !== 'pending') {
      throw new Error('Friend request is not pending');
    }
  }
}
