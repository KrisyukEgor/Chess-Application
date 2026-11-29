import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsOptional, IsString, Matches } from 'class-validator';

import { USERNAME_REGEX } from '@/auth/application';

export class UpdateProfileDto {
  @ApiPropertyOptional()
  @IsOptional()
  @Matches(USERNAME_REGEX)
  username?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @Matches(/^[A-Za-z]{2}$/)
  countryCode?: string;
}
