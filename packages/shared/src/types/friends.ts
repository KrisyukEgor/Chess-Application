import type { Color } from './chess';

export type FriendRequestStatus = 'pending' | 'accepted' | 'declined' | 'cancelled';
export type FriendInvitationStatus = 'pending' | 'accepted' | 'declined' | 'cancelled';

export interface FriendSummaryDto {
  id: string;
  username: string;
  online: boolean;
  inGame: boolean;
}

export interface FriendRequestDto {
  id: string;
  requesterId: string;
  addresseeId: string;
  status: FriendRequestStatus;
  createdAt: string;
  requesterName?: string;
  addresseeName?: string;
}

export interface FriendListDto {
  items: FriendSummaryDto[];
}

export interface FriendInvitationDto {
  id: string;
  inviterId: string;
  inviteeId: string;
  color: Color;
  timeControlMinutes?: number;
  timeControlIncrementSeconds?: number;
  status: FriendInvitationStatus;
  createdAt: string;
  expiresAt: string;
  inviterName?: string;
  inviteeName?: string;
  roomId?: string;
  roomCode?: string;
}
