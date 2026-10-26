import { Color } from '@chess/shared';

import { Entity } from '@/shared/domain';

export interface PlayerProps {
  color: Color;
  timeRemainingMs?: number;
}

export class Player extends Entity<PlayerProps, string> {
  private constructor(userId: string, props: PlayerProps) {
    super(userId, props);
  }

  public static create(userId: string, color: Color, timeRemainingMs?: number): Player {
    if (!userId || userId.trim().length === 0) {
      throw new Error('Player must have a valid userId');
    }
    return new Player(userId, { color, timeRemainingMs });
  }

  get userId(): string {
    return this._id;
  }

  get color(): Color {
    return this.props.color;
  }

  get timeRemainingMs(): number | undefined {
    return this.props.timeRemainingMs;
  }
}
