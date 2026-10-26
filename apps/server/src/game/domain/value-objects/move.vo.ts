import { PieceType,Square } from '@chess/shared';

import { ValueObject } from '@/shared/domain';

export interface MoveProps {
  from: Square;
  to: Square;
  promotion?: Exclude<PieceType, 'p' | 'k'>;
  san?: string;
}

export class Move extends ValueObject<MoveProps> {
  private constructor(props: MoveProps) {
    super(props);
  }

  public static create(props: MoveProps): Move {
    if (!props.from || !props.to) {
      throw new Error('Move must have valid "from" and "to" squares');
    }
    if (props.from === props.to) {
      throw new Error('Move destination must differ from source');
    }
    return new Move(props);
  }

  get from(): Square {
    return this.props.from;
  }

  get to(): Square {
    return this.props.to;
  }

  get promotion(): Exclude<PieceType, 'p' | 'k'> | undefined {
    return this.props.promotion;
  }

  get san(): string | undefined {
    return this.props.san;
  }
}
