import { parsePgn, PgnImportError } from './pgn-import';

const game = [
  '[Event "Club"]',
  '',
  '[White "Alice"]',
  '[Black "Bob"]',
  '[Result "1-0"]',
  '[Date "2026.11.28"]',
  '[TimeControl "300+3"]',
  '',
  '1. f3 {[%clk 0:04:59]} e5 {[%clk 0:04:58]} 2. g4 Qh4# 1-0',
].join('\n');

describe('parsePgn', () => {
  it('Разбирает партию, имена, контроль времени и комментарии clk', () => {
    const [record] = parsePgn(game).games;

    expect(record.whiteName).toBe('Alice');
    expect(record.blackName).toBe('Bob');
    expect(record.timeControl).toEqual({ minutes: 5, incrementSeconds: 3 });
    expect(record.winner).toBe('w');
    expect(record.reason).toBe('checkmate');
    expect(record.moves[0].whiteTimeMs).toBe(299_000);
    expect(record.moves[1].blackTimeMs).toBe(298_000);
    expect(record.initialFen).toBe('rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1');
  });

  it('Разбирает несколько партий из одного текста', () => {
    expect(parsePgn(`${game}\n\n${game}`).games).toHaveLength(2);
  });

  it('Отклоняет Variant кроме Standard', () => {
    const result = parsePgn(
      game.replace('[Event "Club"]', '[Event "Club"]\n[Variant "Chess960"]'),
    );

    expect(result.games).toHaveLength(0);
    expect(result.errors[0].message).toContain('Chess960');
  });

  it('Сообщает номер партии и хода при неверном SAN', () => {
    const broken = game.replace('2. g4 Qh4#', '2. Zz9 Qh4#');
    const result = parsePgn(broken);

    expect(result.games).toHaveLength(0);
    expect(result.errors).toMatchObject([{ game: 1, move: 3 }]);
  });

  it('Принимает хорошие партии из файла с ошибкой', () => {
    const broken = game.replace('2. g4 Qh4#', '2. Zz9 Qh4#');
    const result = parsePgn(`${game}\n\n${broken}\n\n${game}`);

    expect(result.games).toHaveLength(2);
    expect(result.errors).toMatchObject([{ game: 2, move: 3 }]);
  });

  it('Ограничивает размер и число партий', () => {
    expect(() => parsePgn('x'.repeat(5 * 1024 * 1024 + 1))).toThrow(PgnImportError);
    expect(() => parsePgn(Array.from({ length: 101 }, () => game).join('\n\n'))).toThrow(
      PgnImportError,
    );
  });
});
