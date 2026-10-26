import { Uuid } from '@/shared/domain';

export class UserId extends Uuid {
  private constructor(value: string) {
    super(value);
  }

  public static create(value: string): UserId {
    if (!Uuid.isValid(value)) {
      throw new Error(`Invalid UserId UUID: "${value}"`);
    }
    return new UserId(value);
  }

  public static generate(): UserId {
    return new UserId(Uuid.generateValue());
  }
}
