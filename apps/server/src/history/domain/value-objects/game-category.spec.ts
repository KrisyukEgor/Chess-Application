import { classifyCategory } from './game-category';

describe('classifyCategory', () => {
  it('Возвращает undefined без контроля времени', () => {
    expect(classifyCategory()).toBeUndefined();
  });

  it('Разделяет категории на границах 180 и 600 секунд', () => {
    expect(classifyCategory({ minutes: 1, incrementSeconds: 0 })).toBe('bullet');
    expect(classifyCategory({ minutes: 2, incrementSeconds: 1 })).toBe('bullet');
    expect(classifyCategory({ minutes: 1, incrementSeconds: 3 })).toBe('blitz');
    expect(classifyCategory({ minutes: 3, incrementSeconds: 0 })).toBe('blitz');
    expect(classifyCategory({ minutes: 9, incrementSeconds: 1 })).toBe('blitz');
    expect(classifyCategory({ minutes: 9, incrementSeconds: 2 })).toBe('rapid');
    expect(classifyCategory({ minutes: 10, incrementSeconds: 0 })).toBe('rapid');
  });
});
