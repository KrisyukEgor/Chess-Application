import { ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { IsBoolean, IsInt, IsOptional, Min } from 'class-validator';

import { NOTIFICATION_TYPES } from '@/notifications/application';

export class NotificationQueryDto {
  @ApiPropertyOptional({ minimum: 1, default: 1 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  page?: number;
}

export class NotificationSettingsInputDto {
  @ApiPropertyOptional()
  @IsOptional()
  @IsBoolean()
  friend_request?: boolean;

  @ApiPropertyOptional()
  @IsOptional()
  @IsBoolean()
  friend_accept?: boolean;

  @ApiPropertyOptional()
  @IsOptional()
  @IsBoolean()
  game_start?: boolean;

  @ApiPropertyOptional()
  @IsOptional()
  @IsBoolean()
  draw?: boolean;

  @ApiPropertyOptional()
  @IsOptional()
  @IsBoolean()
  takeback?: boolean;

  @ApiPropertyOptional()
  @IsOptional()
  @IsBoolean()
  rematch?: boolean;

  @ApiPropertyOptional()
  @IsOptional()
  @IsBoolean()
  admin?: boolean;
}

export const notificationTypes = NOTIFICATION_TYPES;
