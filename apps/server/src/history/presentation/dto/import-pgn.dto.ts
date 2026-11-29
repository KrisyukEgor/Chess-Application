import { ApiProperty } from '@nestjs/swagger';
import { IsString, MaxLength } from 'class-validator';

export class ImportPgnDto {
  @ApiProperty({ description: 'PGN-текст до 5 МБ' })
  @IsString()
  @MaxLength(5 * 1024 * 1024)
  pgn!: string;
}
