import { MoveDto } from '@chess/shared';

import { Move } from '@/game/domain/value-objects';

const FEN_AFTER = '8/8/8/8/4P3/8/PPPP1PPP/RNBQKBNR b KQkq - 0 1';

const validMove: MoveDto = {
  halfmove: 1,
  from: 'e2',
  to: 'e4',
  san: 'e4',
  uci: 'e2e4',
  fenAfter: FEN_AFTER,
};

describe('Move', () => {
  it('keeps the recorded move fields', () => {
    const move = Move.create({
      ...validMove,
      promotion: 'q',
      whiteTimeMs: 1_000,
      blackTimeMs: 2_000,
    });

    expect(move.halfmove).toBe(1);
    expect(move.from).toBe('e2');
    expect(move.to).toBe('e4');
    expect(move.promotion).toBe('q');
    expect(move.san).toBe('e4');
    expect(move.uci).toBe('e2e4');
    expect(move.fenAfter).toBe(FEN_AFTER);
    expect(move.whiteTimeMs).toBe(1_000);
    expect(move.blackTimeMs).toBe(2_000);
  });

  it('returns a copy with clocks without changing the original', () => {
    const move = Move.create(validMove);
    const timed = move.withClocks(1_000, 2_000);

    expect(timed).not.toBe(move);
    expect(timed.whiteTimeMs).toBe(1_000);
    expect(timed.blackTimeMs).toBe(2_000);
    expect(move.whiteTimeMs).toBeUndefined();
  });

  it.each([
    { ...validMove, halfmove: 0 },
    { ...validMove, san: '' },
    { ...validMove, uci: 'e2e9' },
    { ...validMove, uci: 'zzzz' },
    { ...validMove, fenAfter: 'not a fen' },
    { ...validMove, from: 'e4' as const, to: 'e4' as const },
    { ...validMove, whiteTimeMs: -1 },
    { ...validMove, blackTimeMs: -1 },
  ])('rejects invalid move %p', (props) => {
    expect(() => Move.create(props)).toThrow();
  });
});
