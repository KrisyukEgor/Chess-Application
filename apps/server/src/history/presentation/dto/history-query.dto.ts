import type { Color, GameCategory, GameResult } from '@chess/shared';
import { ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { IsDateString, IsIn, IsInt, IsOptional, IsString, Max, Min } from 'class-validator';

export class HistoryQueryDto {
  @ApiPropertyOptional({ minimum: 1, default: 1 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(1000)
  page?: number;

  @ApiPropertyOptional()
  @IsOptional()
  @IsIn(['win', 'loss', 'draw'])
  result?: GameResult;

  @ApiPropertyOptional()
  @IsOptional()
  @IsDateString()
  from?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsDateString()
  to?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsIn(['w', 'b'])
  color?: Color;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  opponent?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsIn(['bullet', 'blitz', 'rapid'])
  category?: GameCategory;

  @ApiPropertyOptional()
  @IsOptional()
  @IsIn(['true', 'false'])
  rated?: string;
}
