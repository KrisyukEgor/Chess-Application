export interface CountryDto {
  code: string;
  nameRu: string;
  nameEn: string;
}

export interface ProfileColorStatsDto {
  games: number;
  wins: number;
  losses: number;
  draws: number;
}

export interface ProfileStatsDto {
  games: number;
  wins: number;
  losses: number;
  draws: number;
  byCategory: Record<string, number>;
  byColor: Record<'w' | 'b', ProfileColorStatsDto>;
}

export interface ProfileDto {
  id: string;
  username: string;
  country?: CountryDto;
  stats: ProfileStatsDto;
}

export interface UpdateProfileDto {
  username?: string;
  countryCode?: string | null;
}
