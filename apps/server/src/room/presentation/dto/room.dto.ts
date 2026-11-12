import { IsNotEmpty, IsString } from 'class-validator';

export class CreateRoomDto {
  @IsString()
  @IsNotEmpty()
  name: string;

  @IsString()
  @IsNotEmpty()
  hostId: string;
}

export class JoinRoomDto {
  @IsString()
  @IsNotEmpty()
  userId: string;
}

