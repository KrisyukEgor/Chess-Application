import type { Color } from '@chess/shared';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  IsIn,
  IsInt,
  IsNotEmpty,
  IsOptional,
  IsString,
  Max,
  Min,
  ValidateNested,
} from 'class-validator';

class InvitationTimeControlDto {
  @ApiProperty({ minimum: 1, maximum: 180 })
  @IsInt()
  @Min(1)
  @Max(180)
  minutes!: number;

  @ApiProperty({ minimum: 0, maximum: 60 })
  @IsInt()
  @Min(0)
  @Max(60)
  incrementSeconds!: number;
}

export class CreateInvitationDto {
  @ApiProperty()
  @IsString()
  @IsNotEmpty()
  userId!: string;

  @ApiProperty({ enum: ['w', 'b'] })
  @IsIn(['w', 'b'])
  color!: Color;

  @ApiPropertyOptional({ type: InvitationTimeControlDto })
  @IsOptional()
  @ValidateNested()
  @Type(() => InvitationTimeControlDto)
  timeControl?: InvitationTimeControlDto;
}
