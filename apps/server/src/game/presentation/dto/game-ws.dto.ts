import { ChessMoveDto, PieceType, Square } from '@chess/shared';
import { Type } from 'class-transformer';
import {
  IsIn,
  IsInt,
  IsNotEmpty,
  IsOptional,
  IsString,
  IsUUID,
  Matches,
  Max,
  Min,
  ValidateNested,
} from 'class-validator';

import { PROMOTION_PIECES } from '@/game/domain/constants';

export class ChessMoveInputDto implements ChessMoveDto {
  @IsString()
  @IsNotEmpty()
  @Matches(/^[a-h][1-8]$/)
  from: Square;

  @IsString()
  @IsNotEmpty()
  @Matches(/^[a-h][1-8]$/)
  to: Square;

  @IsOptional()
  @IsIn(PROMOTION_PIECES)
  promotion?: Exclude<PieceType, 'p' | 'k'>;
}

export class PingDto {
  @IsInt()
  at: number;
}

export class GameIdDto {
  @IsUUID()
  gameId: string;

  @IsOptional()
  @IsInt()
  @Min(0)
  lastPly?: number;
}

export class MakeMoveDto extends GameIdDto {
  @IsOptional()
  @IsString()
  @IsNotEmpty()
  messageId?: string;

  @IsOptional()
  @IsInt()
  @Min(1)
  halfmove?: number;

  @IsOptional()
  @IsString()
  @IsNotEmpty()
  fenBefore?: string;

  @IsOptional()
  @IsInt()
  @Min(0)
  @Max(10_000)
  rttMs?: number;

  @ValidateNested()
  @Type(() => ChessMoveInputDto)
  move: ChessMoveInputDto;
}
