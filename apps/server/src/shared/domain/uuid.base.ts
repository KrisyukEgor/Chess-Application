import { randomUUID } from 'crypto';

import { ValueObject } from '@/shared/domain/value-object.base';

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export abstract class Uuid extends ValueObject<{ value: string }> {
  protected constructor(value: string) {
    super({ value });
  }

  public static generateValue(): string {
    return randomUUID();
  }

  public static isValid(value: string): boolean {
    return typeof value === 'string' && UUID_REGEX.test(value);
  }

  get value(): string {
    return this.props.value;
  }

  public toString(): string {
    return this.props.value;
  }
}
