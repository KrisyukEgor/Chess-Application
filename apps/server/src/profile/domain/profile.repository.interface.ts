import type { CountryDto, ProfileStatsDto } from '@chess/shared';

export interface ProfileUser {
  id: string;
  username: string;
  role: 'player' | 'admin';
  blockedReason?: string;
  countryCode?: string | null;
}

export interface ProfileUserChanges {
  username?: string;
  usernameNormalized?: string;
  countryCode?: string | null;
}

export interface IProfileRepository {
  findUser(id: string): Promise<ProfileUser | null>;
  findUsernameOwner(normalized: string): Promise<{ id: string } | null>;
  updateUser(id: string, changes: ProfileUserChanges): Promise<ProfileUser>;
  findCountry(code: string): Promise<CountryDto | null>;
  listCountries(): Promise<CountryDto[]>;
  statsFor(userId: string): Promise<ProfileStatsDto>;
}
