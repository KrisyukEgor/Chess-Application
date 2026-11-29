import { Uuid } from '@/shared/domain';

export class RoomId extends Uuid {
  private constructor(value: string) {
    super(value);
  }

  public static create(value: string): RoomId {
    if (!Uuid.isValid(value)) {
      throw new Error(`Invalid RoomId UUID: "${value}"`);
    }
    return new RoomId(value);
  }

  public static generate(): RoomId {
    return new RoomId(Uuid.generateValue());
  }

}
