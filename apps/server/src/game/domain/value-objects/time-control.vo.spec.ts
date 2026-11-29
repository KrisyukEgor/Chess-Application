import { TimeControl } from '@/game/domain/value-objects';

describe('TimeControl', () => {
  it('derives milliseconds from minutes and increment', () => {
    const control = TimeControl.create({ minutes: 3, incrementSeconds: 2 });

    expect(control.initialMs).toBe(180_000);
    expect(control.incrementMs).toBe(2_000);
  });

  it('accepts the limits from the specification', () => {
    expect(TimeControl.create({ minutes: 1, incrementSeconds: 0 }).initialMs).toBe(60_000);
    expect(TimeControl.create({ minutes: 180, incrementSeconds: 60 }).incrementMs).toBe(60_000);
  });

  it.each([
    { minutes: 0, incrementSeconds: 0 },
    { minutes: 181, incrementSeconds: 0 },
    { minutes: 3, incrementSeconds: -1 },
    { minutes: 3, incrementSeconds: 61 },
    { minutes: 2.5, incrementSeconds: 0 },
  ])('rejects invalid control %p', (props) => {
    expect(() => TimeControl.create(props)).toThrow();
  });
});
