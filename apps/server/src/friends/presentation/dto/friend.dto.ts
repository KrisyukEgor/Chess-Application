import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsIn, IsNotEmpty, IsOptional, IsString, MaxLength, MinLength } from 'class-validator';

export class FriendIdDto {
  @ApiProperty()
  @IsString()
  @IsNotEmpty()
  userId!: string;
}

export class FriendSearchDto {
  @ApiProperty()
  @IsString()
  @MinLength(2)
  @MaxLength(20)
  q!: string;
}

export class RequestDirectionDto {
  @ApiPropertyOptional({ enum: ['incoming', 'outgoing'] })
  @IsOptional()
  @IsIn(['incoming', 'outgoing'])
  direction?: 'incoming' | 'outgoing';
}
