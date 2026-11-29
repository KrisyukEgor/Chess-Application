import { Color } from '@chess/shared';

import { Entity } from '@/shared/domain';

export interface PlayerProps {
  color: Color;
  timeRemainingMs?: number;
  hasMoved: boolean;
}

export class Player extends Entity<PlayerProps, string> {
  private constructor(userId: string, props: PlayerProps) {
    super(userId, props);
  }

  public static create(
    userId: string,
    color: Color,
    timeRemainingMs?: number,
    hasMoved = false,
  ): Player {
    if (!userId || userId.trim().length === 0) {
      throw new Error('Player must have a valid userId');
    }
    return new Player(userId, { color, timeRemainingMs, hasMoved });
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

  get hasMoved(): boolean {
    return this.props.hasMoved;
  }

  public setTimeRemaining(timeRemainingMs: number | undefined): void {
    if (timeRemainingMs !== undefined && timeRemainingMs < 0) {
      throw new Error('Player clock cannot be negative');
    }
    this.props.timeRemainingMs = timeRemainingMs;
  }

  public addTime(timeMs: number): void {
    if (this.props.timeRemainingMs === undefined) {
      return;
    }
    this.props.timeRemainingMs += timeMs;
  }

  public markMoved(): void {
    this.props.hasMoved = true;
  }

  public setHasMoved(hasMoved: boolean): void {
    this.props.hasMoved = hasMoved;
  }
}
