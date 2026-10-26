import { Uuid } from '@/shared/domain';

export class GameId extends Uuid {
  private constructor(value: string) {
    super(value);
  }

  public static create(value: string): GameId {
    if (!Uuid.isValid(value)) {
      throw new Error(`Invalid GameId UUID: "${value}"`);
    }
    return new GameId(value);
  }

  public static generate(): GameId {
    return new GameId(Uuid.generateValue());
  }
}
