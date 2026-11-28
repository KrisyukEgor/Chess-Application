import type { HistoryRecord } from '@/history/domain';

import { toPgn } from './pgn';

function record(overrides: Partial<HistoryRecord> = {}): HistoryRecord {
  return {
    id: 'game-1',
    whitePlayerId: 'u1',
    blackPlayerId: 'u2',
    fen: 'rnbqkbnr/pppp1ppp/8/4p3/4P3/5N2/PPPP1PPP/RNBQKB1R b KQkq - 3 2',
    status: 'finished',
    turn: 'b',
    moves: [
      {
        halfmove: 1,
        from: 'e2',
        to: 'e4',
        san: 'e4',
        uci: 'e2e4',
        fenAfter: 'rnbqkbnr/pppppppp/8/8/4P3/8/PPPP1PPP/RNBQKBNR b KQkq e3 0 1',
        whiteTimeMs: 297_000,
      },
      {
        halfmove: 2,
        from: 'e7',
        to: 'e5',
        san: 'e5',
        uci: 'e7e5',
        fenAfter: 'rnbqkbnr/pppp1ppp/8/4p3/4P3/8/PPPP1PPP/RNBQKBNR w KQkq e6 0 2',
        blackTimeMs: 177_000,
      },
    ],
    winner: 'w',
    reason: 'checkmate',
    rated: true,
    timeControl: { minutes: 5, incrementSeconds: 3 },
    startedAt: new Date('2026-11-28T12:00:00.000Z'),
    finishedAt: new Date('2026-11-28T12:04:00.000Z'),
    ...overrides,
  };
}

describe('toPgn', () => {
  it('Пишет теги, результат и остаток времени в комментариях', () => {
    const pgn = toPgn(record(), { white: 'Alice', black: 'Bob' });

    expect(pgn).toContain('[White "Alice"]');
    expect(pgn).toContain('[Black "Bob"]');
    expect(pgn).toContain('[Date "2026.11.28"]');
    expect(pgn).toContain('[Result "1-0"]');
    expect(pgn).toContain('[TimeControl "300+3"]');
    expect(pgn).toContain('[TerminationCode "checkmate"]');
    expect(pgn).toContain('1. e4 {[%clk 0:04:57]} e5 {[%clk 0:02:57]}');
    expect(pgn).not.toContain('[SetUp');
  });

  it('Не выдумывает SetUp/FEN, если стартовая позиция неизвестна', () => {
    const pgn = toPgn(
      record({ fen: '8/8/8/8/8/8/8/K6k w - - 0 1', moves: [], reason: undefined }),
      { white: 'Alice', black: 'Bob' },
    );

    expect(pgn).not.toContain('[SetUp');
    expect(pgn).not.toContain('[FEN');
  });
});
