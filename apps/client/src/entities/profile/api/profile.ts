import type { CountryDto, ProfileDto, UpdateProfileDto } from '@chess/shared';

import { apiRequest } from '@/shared/api';

export function getMyProfile(signal?: AbortSignal): Promise<ProfileDto> {
  return apiRequest<ProfileDto>('/profile/me', { signal });
}

export function getPublicProfile(id: string, signal?: AbortSignal): Promise<ProfileDto> {
  return apiRequest<ProfileDto>(`/profiles/${id}`, { signal });
}

export function updateProfile(input: UpdateProfileDto): Promise<ProfileDto> {
  return apiRequest<ProfileDto>('/profile/me', {
    method: 'PATCH',
    body: JSON.stringify(input),
  });
}

export function getCountries(signal?: AbortSignal): Promise<CountryDto[]> {
  return apiRequest<CountryDto[]>('/countries', { signal });
}
