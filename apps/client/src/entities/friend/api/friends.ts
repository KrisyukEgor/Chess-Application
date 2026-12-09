import type {
  FriendInvitationDto,
  FriendListDto,
  FriendRequestDto,
  GameHistoryItemDto,
} from '@chess/shared';

import { apiRequest } from '@/shared/api';

export function searchFriends(query: string, signal?: AbortSignal): Promise<FriendListDto> {
  return apiRequest<FriendListDto>(`/friends/search?q=${encodeURIComponent(query)}`, { signal });
}

export function listFriends(signal?: AbortSignal): Promise<FriendListDto> {
  return apiRequest<FriendListDto>('/friends', { signal });
}

export function listRequests(
  direction: 'incoming' | 'outgoing',
  signal?: AbortSignal,
): Promise<FriendRequestDto[]> {
  return apiRequest<FriendRequestDto[]>(`/friends/requests?direction=${direction}`, { signal });
}

export function sendFriendRequest(userId: string): Promise<FriendRequestDto> {
  return apiRequest<FriendRequestDto>('/friends/requests', {
    method: 'POST',
    body: JSON.stringify({ userId }),
  });
}

export function answerRequest(id: string, action: 'accept' | 'decline' | 'cancel'): Promise<FriendRequestDto> {
  return apiRequest<FriendRequestDto>(`/friends/requests/${id}/${action}`, { method: 'POST' });
}

export function removeFriend(id: string): Promise<void> {
  return apiRequest<void>(`/friends/${id}`, { method: 'DELETE' });
}

export function blockFriend(id: string): Promise<void> {
  return apiRequest<void>(`/friends/${id}/block`, { method: 'POST' });
}

export function unblockFriend(id: string): Promise<void> {
  return apiRequest<void>(`/friends/${id}/block`, { method: 'DELETE' });
}

export function friendGames(id: string, signal?: AbortSignal): Promise<GameHistoryItemDto[]> {
  return apiRequest<GameHistoryItemDto[]>(`/friends/${id}/games`, { signal });
}

export interface CreateInvitationInput {
  userId: string;
  color: 'w' | 'b';
  timeControl?: { minutes: number; incrementSeconds: number };
}

export function createInvitation(
  input: CreateInvitationInput,
): Promise<FriendInvitationDto> {
  return apiRequest<FriendInvitationDto>('/friends/invitations', {
    method: 'POST',
    body: JSON.stringify(input),
  });
}

export function listInvitations(
  direction: 'incoming' | 'outgoing',
  signal?: AbortSignal,
): Promise<FriendInvitationDto[]> {
  return apiRequest<FriendInvitationDto[]>(
    `/friends/invitations?direction=${direction}`,
    { signal },
  );
}

export function answerInvitation(
  id: string,
  action: 'accept' | 'decline' | 'cancel',
): Promise<FriendInvitationDto> {
  return apiRequest<FriendInvitationDto>(`/friends/invitations/${id}/${action}`, {
    method: 'POST',
  });
}
