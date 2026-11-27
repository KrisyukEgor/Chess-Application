import { Color, RoomRole } from '@chess/shared';
import { Type } from 'class-transformer';
import {
  IsBoolean,
  IsIn,
  IsInt,
  IsOptional,
  Max,
  Min,
  ValidateNested,
} from 'class-validator';

class TimeControlInputDto {
  @IsInt()
  @Min(1)
  @Max(180)
  minutes: number;

  @IsInt()
  @Min(0)
  @Max(60)
  incrementSeconds: number;
}

export class CreateRoomDto {
  @IsIn(['w', 'b'])
  creatorColor: Color;

  @IsOptional()
  @ValidateNested()
  @Type(() => TimeControlInputDto)
  timeControl?: TimeControlInputDto;

  @IsBoolean()
  rated: boolean;

  @IsBoolean()
  allowObservers: boolean;
}

export class JoinRoomDto {
  @IsIn(['white', 'black', 'observer'])
  role: RoomRole;
}
