import { ValueObject } from '@/shared/domain';

export interface TimeControlProps {
  minutes: number;
  incrementSeconds: number;
}

export class TimeControl extends ValueObject<TimeControlProps> {
  private constructor(props: TimeControlProps) {
    super(props);
  }

  public static create(props: TimeControlProps): TimeControl {
    if (!Number.isInteger(props.minutes) || props.minutes < 1 || props.minutes > 180) {
      throw new Error('Time control minutes must be an integer between 1 and 180');
    }
    if (
      !Number.isInteger(props.incrementSeconds) ||
      props.incrementSeconds < 0 ||
      props.incrementSeconds > 60
    ) {
      throw new Error('Time control increment must be an integer between 0 and 60 seconds');
    }
    return new TimeControl(props);
  }

  get minutes(): number {
    return this.props.minutes;
  }

  get incrementSeconds(): number {
    return this.props.incrementSeconds;
  }

  get initialMs(): number {
    return this.props.minutes * 60_000;
  }

  get incrementMs(): number {
    return this.props.incrementSeconds * 1_000;
  }
}
