import type { FriendInvitation } from './friend-invitation.entity';
import type { FriendRequest } from './friend-request.entity';

export type RequestDirection = 'incoming' | 'outgoing';
export type InvitationDirection = 'incoming' | 'outgoing';

export interface IFriendRepository {
  findRequestById(id: string): Promise<FriendRequest | null>;
  findRequestBetween(requesterId: string, addresseeId: string): Promise<FriendRequest | null>;
  listRequests(userId: string, direction: RequestDirection): Promise<FriendRequest[]>;
  countOutgoing(userId: string): Promise<number>;
  saveRequest(request: FriendRequest): Promise<void>;

  areFriends(userId: string, friendId: string): Promise<boolean>;
  listFriendIds(userId: string): Promise<string[]>;
  addFriendship(userId: string, friendId: string): Promise<void>;
  removeFriendship(userId: string, friendId: string): Promise<void>;
  removeRequestsBetween(userId: string, otherId: string): Promise<void>;

  isBlocked(userId: string, blockedId: string): Promise<boolean>;
  listBlockedIds(userId: string): Promise<string[]>;
  block(userId: string, blockedId: string): Promise<void>;
  unblock(userId: string, blockedId: string): Promise<void>;

  findInvitationById(id: string): Promise<FriendInvitation | null>;
  findInvitationBetween(inviterId: string, inviteeId: string): Promise<FriendInvitation | null>;
  listInvitations(userId: string, direction: InvitationDirection): Promise<FriendInvitation[]>;
  saveInvitation(invitation: FriendInvitation): Promise<void>;
  deleteInvitationsBetween(userId: string, otherId: string): Promise<void>;
}
