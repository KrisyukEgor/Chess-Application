import { Color } from '@chess/shared';

import { ValueObject } from '@/shared/domain';

export class FenString extends ValueObject<{ value: string }> {
  public static readonly INITIAL = 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';

  private constructor(value: string) {
    super({ value });
  }

  public static create(value: string): FenString {
    const trimmed = value?.trim();
    if (!trimmed) {
      throw new Error('FEN string cannot be empty');
    }
    const parts = trimmed.split(/\s+/);
    if (parts.length !== 6) {
      throw new Error(`Invalid FEN: expected 6 parts, got ${parts.length}`);
    }
    return new FenString(trimmed);
  }

  public static initial(): FenString {
    return new FenString(FenString.INITIAL);
  }

  get value(): string {
    return this.props.value;
  }

  get activeColor(): Color {
    const parts = this.props.value.split(/\s+/);
    return parts[1] === 'b' ? 'b' : 'w';
  }
}
