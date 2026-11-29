import { randomInt } from 'node:crypto';

import {
  ROOM_CODE_ALPHABET,
  ROOM_CODE_LENGTH,
} from '@/room/domain/constants';

export class RoomCode {
  private constructor(private readonly value: string) {}

  public static generate(): RoomCode {
    let code = '';
    for (let i = 0; i < ROOM_CODE_LENGTH; i += 1) {
      code += ROOM_CODE_ALPHABET[randomInt(ROOM_CODE_ALPHABET.length)];
    }
    return new RoomCode(code);
  }

  public static create(value: string): RoomCode {
    const normalized = value.trim().toUpperCase();
    if (
      normalized.length !== ROOM_CODE_LENGTH ||
      [...normalized].some((character) => !ROOM_CODE_ALPHABET.includes(character))
    ) {
      throw new Error(`Invalid room code: ${value}`);
    }
    return new RoomCode(normalized);
  }

  public get code(): string {
    return this.value;
  }

  public equals(other: RoomCode): boolean {
    return this.value === other.value;
  }
}
