import { Chess, Move } from 'chess.js';

const KIWIPETE_FEN =
  'r3k2r/p1ppqpb1/bn2pnp1/3PN3/1p2P3/2N2Q1p/PPPBBPPP/R3K2R w KQkq - 0 1';

function perft(chess: Chess, depth: number): number {
  if (depth === 0) {
    return 1;
  }

  let nodes = 0;
  for (const move of chess.moves({ verbose: true }) as Move[]) {
    chess.move(move);
    nodes += perft(chess, depth - 1);
    chess.undo();
  }
  return nodes;
}

describe('chess.js perft', () => {
  it('matches the reference counts from the initial position', () => {
    const chess = new Chess();

    expect(perft(chess, 1)).toBe(20);
    expect(perft(chess, 2)).toBe(400);
    expect(perft(chess, 3)).toBe(8902);
    expect(perft(chess, 4)).toBe(197281);
  });

  it('matches the reference counts from Kiwipete', () => {
    const chess = new Chess(KIWIPETE_FEN);

    expect(perft(chess, 1)).toBe(48);
    expect(perft(chess, 2)).toBe(2039);
    expect(perft(chess, 3)).toBe(97862);
  });
});
