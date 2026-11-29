import { MoveDto, PieceType } from '@chess/shared';

import { UCI_PATTERN } from '@/game/domain/constants';
import { ValueObject } from '@/shared/domain';

import { FenString } from './fen-string.vo';

export class Move extends ValueObject<MoveDto> {
  private constructor(props: MoveDto) {
    super(props);
  }

  public static create(props: MoveDto): Move {
    if (!Number.isInteger(props.halfmove) || props.halfmove < 1) {
      throw new Error('Move halfmove number must be a positive integer');
    }
    if (!props.from || !props.to) {
      throw new Error('Move must have valid "from" and "to" squares');
    }
    if (props.from === props.to) {
      throw new Error('Move destination must differ from source');
    }
    if (!props.san?.trim()) {
      throw new Error('Move must have SAN');
    }
    if (!UCI_PATTERN.test(props.uci)) {
      throw new Error(`Invalid UCI move: "${props.uci}"`);
    }
    FenString.create(props.fenAfter);
    if (props.whiteTimeMs !== undefined && props.whiteTimeMs < 0) {
      throw new Error('White clock cannot be negative');
    }
    if (props.blackTimeMs !== undefined && props.blackTimeMs < 0) {
      throw new Error('Black clock cannot be negative');
    }
    return new Move(props);
  }

  get halfmove(): number {
    return this.props.halfmove;
  }

  get from(): MoveDto['from'] {
    return this.props.from;
  }

  get to(): MoveDto['to'] {
    return this.props.to;
  }

  get promotion(): Exclude<PieceType, 'p' | 'k'> | undefined {
    return this.props.promotion;
  }

  get san(): string {
    return this.props.san;
  }

  get uci(): string {
    return this.props.uci;
  }

  get fenAfter(): string {
    return this.props.fenAfter;
  }

  get whiteTimeMs(): number | undefined {
    return this.props.whiteTimeMs;
  }

  get blackTimeMs(): number | undefined {
    return this.props.blackTimeMs;
  }

  public withClocks(whiteTimeMs?: number, blackTimeMs?: number): Move {
    return new Move({ ...this.props, whiteTimeMs, blackTimeMs });
  }
}
