import { GameSnapshot } from '@/game/application';
import { FenString, Game, GameId, Move, Player } from '@/game/domain';

import { GamePresenter } from './game.presenter';

const FEN_AFTER_E4 =
  'rnbqkbnr/pppppppp/8/8/4P3/8/PPPP1PPP/RNBQKBNR b KQkq e3 0 1';

function started(): Game {
  return Game.create(
    GameId.generate(),
    Player.create('white', 'w'),
    Player.create('black', 'b'),
  );
}

function playE4(game: Game): void {
  const move = Move.create({
    halfmove: 1,
    from: 'e2',
    to: 'e4',
    san: 'e4',
    uci: 'e2e4',
    fenAfter: FEN_AFTER_E4,
  });
  game.applyMove(move, FenString.create(FEN_AFTER_E4));
}

function snapshot(game: Game, overrides: Partial<GameSnapshot> = {}): GameSnapshot {
  return {
    game,
    isCheck: false,
    isCheckmate: false,
    isDraw: false,
    whiteTimeMs: 181_000,
    blackTimeMs: 180_000,
    serverTime: new Date('2026-11-14T12:00:00.000Z'),
    ...overrides,
  };
}

describe('GamePresenter', () => {
  it('maps the board, clocks and moves', () => {
    const game = started();
    playE4(game);

    const dto = GamePresenter.toDto(snapshot(game));

    expect(dto).toMatchObject({
      id: game.id,
      fen: FEN_AFTER_E4,
      turn: 'b',
      status: 'in_progress',
      isCheck: false,
      isCheckmate: false,
      isDraw: false,
      winner: null,
      whiteTimeMs: 181_000,
      blackTimeMs: 180_000,
      serverTime: '2026-11-14T12:00:00.000Z',
    });
    expect(dto.reason).toBeUndefined();
    expect(dto.lastPly).toBe(1);
    expect(dto.moves).toHaveLength(1);
    expect(dto.moves[0]).toMatchObject({
      halfmove: 1,
      from: 'e2',
      to: 'e4',
      san: 'e4',
      uci: 'e2e4',
      fenAfter: FEN_AFTER_E4,
    });
  });

  it('maps pending draw and takeback offers', () => {
    const game = started();
    playE4(game);
    game.offerDraw('w');
    game.requestTakeback('w');

    const dto = GamePresenter.toDto(snapshot(game));

    expect(dto.drawOffer).toEqual({ by: 'w' });
    expect(dto.takebackRequest).toEqual({ by: 'w', plies: 1 });
  });

  it('maps a finished game reason and winner', () => {
    const game = started();
    game.resign('w');

    const dto = GamePresenter.toDto(snapshot(game));

    expect(dto.status).toBe('finished');
    expect(dto.winner).toBe('b');
    expect(dto.reason).toBe('resignation');
  });
});
