import { DrawReason } from '@chess/shared';

import { FenString, Game, GameId, Move, MoveOutcome, Player, TimeControl } from '@/game/domain';

function fenAfter(halfmove: number): string {
  return `8/8/8/8/8/8/8/K6k ${halfmove % 2 === 1 ? 'b' : 'w'} - - 0 1`;
}

function move(halfmove: number): Move {
  return Move.create({
    halfmove,
    from: 'e2',
    to: 'e4',
    san: 'e4',
    uci: 'e2e4',
    fenAfter: fenAfter(halfmove),
  });
}

function started(options: { timeControl?: TimeControl } = {}): Game {
  return Game.create(
    GameId.generate(),
    Player.create('white', 'w'),
    Player.create('black', 'b'),
    options,
  );
}

function apply(
  game: Game,
  halfmove: number,
  timing: { now?: Date; rttMs?: number } = {},
  outcome: MoveOutcome = { kind: 'none' },
): void {
  const next = move(halfmove);
  game.applyMove(next, FenString.create(next.fenAfter), outcome, timing);
}

describe('Game', () => {
  describe('creation', () => {
    it('waits for the second player', () => {
      const game = Game.create(GameId.generate(), Player.create('white', 'w'));

      expect(game.status).toBe('waiting');
      expect(game.startedAt).toBeUndefined();
      expect(game.lastMoveAt).toBeUndefined();
    });

    it('starts when both players are seated', () => {
      const game = started();

      expect(game.status).toBe('in_progress');
      expect(game.startedAt).toBeInstanceOf(Date);
    });

    it('gives both players the initial clock', () => {
      const game = started({
        timeControl: TimeControl.create({ minutes: 3, incrementSeconds: 2 }),
      });

      expect(game.whitePlayer.timeRemainingMs).toBe(180_000);
      expect(game.blackPlayer?.timeRemainingMs).toBe(180_000);
    });

    it('starts a waiting game when black joins', () => {
      const game = Game.create(GameId.generate(), Player.create('white', 'w'));
      game.joinBlack(Player.create('black', 'b'));

      expect(game.status).toBe('in_progress');
      expect(game.lastMoveAt).toBeInstanceOf(Date);
    });

    it('rejects the white player joining as black', () => {
      const game = Game.create(GameId.generate(), Player.create('white', 'w'));

      expect(() => game.joinBlack(Player.create('white', 'b'))).toThrow();
    });

    it('rejects seats with the wrong color', () => {
      expect(() => Game.create(GameId.generate(), Player.create('white', 'b'))).toThrow();
      expect(() =>
        Game.create(
          GameId.generate(),
          Player.create('white', 'w'),
          Player.create('black', 'w'),
        ),
      ).toThrow();

      const game = Game.create(GameId.generate(), Player.create('white', 'w'));
      expect(() => game.joinBlack(Player.create('black', 'w'))).toThrow();
    });
  });

  describe('moves', () => {
    it('records the move and switches the turn', () => {
      const game = started();

      apply(game, 1);

      expect(game.moves).toHaveLength(1);
      expect(game.moves[0].san).toBe('e4');
      expect(game.moves[0].uci).toBe('e2e4');
      expect(game.moves[0].fenAfter).toBe(fenAfter(1));
      expect(game.fen.value).toBe(fenAfter(1));
      expect(game.turn).toBe('b');
    });

    it('rejects a move out of order', () => {
      const game = started();

      expect(() => apply(game, 2)).toThrow();
    });

    it('rejects a move whose FEN differs from the position', () => {
      const game = started();
      const next = move(1);

      expect(() => game.applyMove(next, FenString.initial())).toThrow();
    });

    it('rejects a move before the game starts', () => {
      const game = Game.create(GameId.generate(), Player.create('white', 'w'));

      expect(() => apply(game, 1)).toThrow();
    });

    it('rejects a move after the game is finished', () => {
      const game = started();
      game.resign('w');

      expect(() => apply(game, 1)).toThrow();
    });
  });

  describe('clocks', () => {
    it('keeps the first move of each player free and adds the increment', () => {
      const game = started({
        timeControl: TimeControl.create({ minutes: 3, incrementSeconds: 2 }),
      });
      const start = game.lastMoveAt!.getTime();

      apply(game, 1, { now: new Date(start + 10_000) });
      apply(game, 2, { now: new Date(start + 20_000) });

      expect(game.whitePlayer.timeRemainingMs).toBe(182_000);
      expect(game.blackPlayer?.timeRemainingMs).toBe(182_000);
    });

    it('subtracts the elapsed time and the half RTT from the clock', () => {
      const game = started({
        timeControl: TimeControl.create({ minutes: 3, incrementSeconds: 2 }),
      });
      const start = game.lastMoveAt!.getTime();

      apply(game, 1, { now: new Date(start + 1_000) });
      apply(game, 2, { now: new Date(start + 2_000) });
      const thirdMoveStart = game.lastMoveAt!.getTime();
      apply(game, 3, { now: new Date(thirdMoveStart + 5_000), rttMs: 1_000 });

      expect(game.whitePlayer.timeRemainingMs).toBe(179_200);
    });

    it('does not run the clock of a player who has not moved yet', () => {
      const game = started({
        timeControl: TimeControl.create({ minutes: 3, incrementSeconds: 2 }),
      });
      apply(game, 1, { now: new Date(game.lastMoveAt!.getTime() + 10_000) });

      expect(game.remainingMs('b', new Date(game.lastMoveAt!.getTime() + 10_000))).toBe(180_000);
    });

    it('counts down the clock of the player to move', () => {
      const game = started({
        timeControl: TimeControl.create({ minutes: 3, incrementSeconds: 2 }),
      });
      const start = game.lastMoveAt!.getTime();
      apply(game, 1, { now: new Date(start + 1_000) });
      apply(game, 2, { now: new Date(start + 2_000) });

      expect(game.remainingMs('w', new Date(game.lastMoveAt!.getTime() + 3_000))).toBe(179_000);
      expect(game.remainingMs('b', new Date(game.lastMoveAt!.getTime() + 3_000))).toBe(182_000);
    });

    it('stops the clock at zero', () => {
      const game = started({
        timeControl: TimeControl.create({ minutes: 1, incrementSeconds: 0 }),
      });
      const start = game.lastMoveAt!.getTime();
      apply(game, 1, { now: new Date(start + 1_000) });
      apply(game, 2, { now: new Date(start + 2_000) });
      apply(game, 3, { now: new Date(start + 120_000) });

      expect(game.whitePlayer.timeRemainingMs).toBe(0);
    });

    it('has no clocks without a time control', () => {
      const game = started();
      apply(game, 1);

      expect(game.remainingMs('w')).toBeUndefined();
      expect(game.moves[0].whiteTimeMs).toBeUndefined();
    });

    it('finishes on timeout with a win', () => {
      const game = started({
        timeControl: TimeControl.create({ minutes: 3, incrementSeconds: 2 }),
      });

      game.finishOnTime('w', false);

      expect(game.status).toBe('finished');
      expect(game.winner).toBe('b');
      expect(game.reason).toBe('timeout');
      expect(game.whitePlayer.timeRemainingMs).toBe(0);
    });

    it('finishes on timeout with a draw when the opponent cannot mate', () => {
      const game = started({
        timeControl: TimeControl.create({ minutes: 3, incrementSeconds: 2 }),
      });

      game.finishOnTime('w', true);

      expect(game.winner).toBe('draw');
      expect(game.reason).toBe('timeout');
    });
  });

  describe('finishing', () => {
    it('finishes with checkmate', () => {
      const game = started();

      apply(game, 1, {}, { kind: 'checkmate' });

      expect(game.status).toBe('finished');
      expect(game.winner).toBe('w');
      expect(game.reason).toBe('checkmate');
    });

    it.each<DrawReason>(['stalemate', 'repetition', 'fifty_moves', 'insufficient_material'])(
      'finishes with the %s draw reason',
      (reason) => {
        const game = started();

        apply(game, 1, {}, { kind: 'draw', reason });

        expect(game.status).toBe('finished');
        expect(game.winner).toBe('draw');
        expect(game.reason).toBe(reason);
      },
    );

    it('finishes by resignation', () => {
      const game = started();

      game.resign('w');

      expect(game.winner).toBe('b');
      expect(game.reason).toBe('resignation');
    });

    it('rejects resigning an inactive game', () => {
      const game = Game.create(GameId.generate(), Player.create('white', 'w'));

      expect(() => game.resign('w')).toThrow();
    });
  });

  describe('abort', () => {
    it('aborts before the second halfmove', () => {
      const game = started();
      apply(game, 1);

      game.abort();

      expect(game.status).toBe('finished');
      expect(game.winner).toBeNull();
      expect(game.reason).toBe('aborted');
    });

    it('does not abort after the second halfmove', () => {
      const game = started();
      apply(game, 1);
      apply(game, 2);

      expect(() => game.abort()).toThrow();
    });

    it('auto aborts when the first move is late', () => {
      const game = started();

      expect(game.autoAbort(new Date(game.lastMoveAt!.getTime() + 59_000))).toBe(false);
      expect(game.autoAbort(new Date(game.lastMoveAt!.getTime() + 61_000))).toBe(true);
      expect(game.reason).toBe('aborted');
    });

    it('auto aborts when the first reply is late', () => {
      const game = started();
      apply(game, 1);

      expect(game.autoAbort(new Date(game.lastMoveAt!.getTime() + 61_000))).toBe(true);
    });
  });

  describe('draw offer', () => {
    it('accepts a draw offered by the opponent', () => {
      const game = started();
      game.offerDraw('w');

      game.acceptDraw('b');

      expect(game.status).toBe('finished');
      expect(game.winner).toBe('draw');
      expect(game.reason).toBe('draw_agreement');
    });

    it('does not let the offerer accept their own offer', () => {
      const game = started();
      game.offerDraw('w');

      expect(() => game.acceptDraw('w')).toThrow();
    });

    it('does not allow two offers at once', () => {
      const game = started();
      game.offerDraw('w');

      expect(() => game.offerDraw('b')).toThrow();
    });

    it('clears the offer when a move is made', () => {
      const game = started();
      game.offerDraw('w');

      apply(game, 1);

      expect(game.drawOffer).toBeUndefined();
    });

    it('declines and allows a repeat only after the offerer moved', () => {
      const game = started();
      game.offerDraw('w');
      game.declineDraw('b');

      expect(() => game.offerDraw('w')).toThrow();

      apply(game, 1);
      game.offerDraw('w');

      expect(game.drawOffer?.by).toBe('w');
    });

    it('does not let the offerer decline their own offer', () => {
      const game = started();
      game.offerDraw('w');

      expect(() => game.declineDraw('w')).toThrow();
    });
  });

  describe('takeback', () => {
    it('takes back one halfmove when the requester moved last', () => {
      const game = started();
      apply(game, 1);
      apply(game, 2);

      game.requestTakeback('b');
      game.acceptTakeback('w');

      expect(game.moves).toHaveLength(1);
      expect(game.fen.value).toBe(fenAfter(1));
      expect(game.turn).toBe('b');
    });

    it('takes back two halfmoves when the opponent moved last', () => {
      const game = started();
      apply(game, 1);
      apply(game, 2);

      game.requestTakeback('w');
      game.acceptTakeback('b');

      expect(game.moves).toHaveLength(0);
      expect(game.fen.value).toBe(FenString.INITIAL);
      expect(game.turn).toBe('w');
    });

    it('restores the clocks from before the first removed halfmove', () => {
      const game = started({
        timeControl: TimeControl.create({ minutes: 3, incrementSeconds: 2 }),
      });
      const start = game.lastMoveAt!.getTime();
      apply(game, 1, { now: new Date(start + 1_000) });
      apply(game, 2, { now: new Date(start + 2_000) });
      apply(game, 3, { now: new Date(start + 7_000) });

      game.requestTakeback('w');
      game.acceptTakeback('b');

      expect(game.whitePlayer.timeRemainingMs).toBe(182_000);
      expect(game.blackPlayer?.timeRemainingMs).toBe(182_000);
      expect(game.turn).toBe('w');
    });

    it('declines without changing the game', () => {
      const game = started();
      apply(game, 1);
      game.requestTakeback('w');

      game.declineTakeback('b');

      expect(game.takebackRequest).toBeUndefined();
      expect(game.moves).toHaveLength(1);
      expect(() => game.acceptTakeback('b')).toThrow();
    });

    it('rejects a request without moves or a second pending request', () => {
      const game = started();

      expect(() => game.requestTakeback('w')).toThrow();

      apply(game, 1);
      game.requestTakeback('w');

      expect(() => game.requestTakeback('b')).toThrow();
    });

    it('rejects a request when the pair of halfmoves does not exist yet', () => {
      const game = started();
      apply(game, 1);

      expect(() => game.requestTakeback('b')).toThrow();
    });

    it('clears a pending takeback request when a move is made', () => {
      const game = started();
      apply(game, 1);
      apply(game, 2);
      game.requestTakeback('b');

      apply(game, 3);

      expect(game.takebackRequest).toBeUndefined();
      expect(() => game.acceptTakeback('w')).toThrow();
    });

    it('does not auto abort from the original start time after a takeback to zero', () => {
      const game = started();
      const start = game.lastMoveAt!.getTime();
      apply(game, 1, { now: new Date(start + 1_000) });
      apply(game, 2, { now: new Date(start + 2_000) });
      const acceptAt = new Date(start + 3_000);
      game.requestTakeback('w');
      game.acceptTakeback('b', acceptAt);

      expect(game.moves).toHaveLength(0);
      expect(game.autoAbort(new Date(start + 61_000))).toBe(false);
      expect(game.autoAbort(new Date(acceptAt.getTime() + 61_000))).toBe(true);
    });
  });
});
