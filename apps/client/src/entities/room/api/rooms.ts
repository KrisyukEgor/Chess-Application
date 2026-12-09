import type { CreateRoomDto, RoomDto, RoomRole } from '@chess/shared';

import { apiRequest } from '@/shared/api';

export interface JoinRoomResult {
  room: RoomDto;
  gameId?: string;
}

export function createRoom(dto: CreateRoomDto): Promise<RoomDto> {
  return apiRequest<RoomDto>('/rooms', {
    method: 'POST',
    body: JSON.stringify(dto),
  });
}

export function getRoom(id: string, signal?: AbortSignal): Promise<RoomDto> {
  return apiRequest<RoomDto>(`/rooms/${id}`, { signal });
}

export function getRoomByCode(code: string, signal?: AbortSignal): Promise<RoomDto> {
  return apiRequest<RoomDto>(`/rooms/code/${encodeURIComponent(code.trim())}`, { signal });
}

export function joinRoom(id: string, role: RoomRole): Promise<JoinRoomResult> {
  return apiRequest<JoinRoomResult>(`/rooms/${id}/join`, {
    method: 'POST',
    body: JSON.stringify({ role }),
  });
}

export function leaveRoom(id: string): Promise<RoomDto> {
  return apiRequest<RoomDto>(`/rooms/${id}/leave`, { method: 'POST' });
}

export function cancelRoom(id: string): Promise<RoomDto> {
  return apiRequest<RoomDto>(`/rooms/${id}/cancel`, { method: 'POST' });
}

export function requestRematch(id: string): Promise<RoomDto> {
  return apiRequest<RoomDto>(`/rooms/${id}/rematch`, { method: 'POST' });
}

export function acceptRematch(id: string): Promise<JoinRoomResult> {
  return apiRequest<JoinRoomResult>(`/rooms/${id}/rematch/accept`, { method: 'POST' });
}
