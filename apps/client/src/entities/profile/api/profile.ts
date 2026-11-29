import type { CountryDto, ProfileDto, UpdateProfileDto } from '@chess/shared';

import { apiRequest } from '@/shared/api';

export function getMyProfile(): Promise<ProfileDto> {
  return apiRequest<ProfileDto>('/profile/me');
}

export function getPublicProfile(id: string): Promise<ProfileDto> {
  return apiRequest<ProfileDto>(`/profiles/${id}`);
}

export function updateProfile(input: UpdateProfileDto): Promise<ProfileDto> {
  return apiRequest<ProfileDto>('/profile/me', {
    method: 'PATCH',
    body: JSON.stringify(input),
  });
}

export function getCountries(): Promise<CountryDto[]> {
  return apiRequest<CountryDto[]>('/countries');
}
