import { ChessMoveDto, PieceType, Square } from '@chess/shared';
import { Type } from 'class-transformer';
import {
  IsEnum,
  IsIn,
  IsNotEmpty,
  IsOptional,
  IsString,
  IsUUID,
  ValidateNested,
} from 'class-validator';

const PROMOTION_PIECES = ['n', 'b', 'r', 'q'] as const;

export class ChessMoveInputDto implements ChessMoveDto {
  @IsString()
  @IsNotEmpty()
  from: Square;

  @IsString()
  @IsNotEmpty()
  to: Square;

  @IsOptional()
  @IsIn(PROMOTION_PIECES)
  promotion?: Exclude<PieceType, 'p' | 'k'>;
}

export class JoinGameDto {
  @IsString()
  @IsNotEmpty()
  gameId: string;

  @IsString()
  @IsNotEmpty()
  userId: string;
}

export class MakeMoveDto {
  @IsString()
  @IsNotEmpty()
  gameId: string;

  @IsString()
  @IsNotEmpty()
  userId: string;

  @ValidateNested()
  @Type(() => ChessMoveInputDto)
  move: ChessMoveInputDto;
}

export class ResignDto {
  @IsString()
  @IsNotEmpty()
  gameId: string;

  @IsString()
  @IsNotEmpty()
  userId: string;
}
