import {
  BadRequestException,
  ForbiddenException,
  NotFoundException,
} from '@nestjs/common';
import { Chess } from 'chess.js';

import {
  FenString,
  Game,
  GameId,
  IGameRepository,
  Move,
  Player,
  TimeControl,
} from '@/game/domain';
import { IEventBus } from '@/shared/application';
import { IDomainEvent } from '@/shared/domain';

import { GameService } from './game.service';

class FakeGameRepository implements IGameRepository {
  public game: Game | null = null;
  public saveCount = 0;

  public async findById(id: GameId): Promise<Game | null> {
    return this.game?.id === id.value ? this.game : null;
  }

  public async save(game: Game): Promise<void> {
    this.game = game;
    this.saveCount += 1;
  }
}

class ConcurrencyTrackingRepository extends FakeGameRepository {
  public activeFinds = 0;
  public maxActiveFinds = 0;

  public async findById(id: GameId): Promise<Game | null> {
    this.activeFinds += 1;
    this.maxActiveFinds = Math.max(this.maxActiveFinds, this.activeFinds);
    await new Promise((resolve) => setTimeout(resolve, 5));
    this.activeFinds -= 1;
    return super.findById(id);
  }
}

class FakeEventBus implements IEventBus {
  public readonly events: IDomainEvent[] = [];

  public async publish(event: IDomainEvent): Promise<void> {
    this.events.push(event);
  }

  public async publishAll(events: IDomainEvent[]): Promise<void> {
    this.events.push(...events);
  }

  public subscribe(): void {}
}

const timeControl = (minutes: number, incrementSeconds: number): TimeControl =>
  TimeControl.create({ minutes, incrementSeconds });

function setup(): {
  service: GameService;
  repository: FakeGameRepository;
  eventBus: FakeEventBus;
} {
  const repository = new FakeGameRepository();
  const eventBus = new FakeEventBus();
  return { service: new GameService(repository, eventBus), repository, eventBus };
}

async function started(
  service: GameService,
  options: { timeControl?: TimeControl } = {},
): Promise<Game> {
  return service.createGameBetween('white', 'black', options);
}

function agedGame(): Game {
  const chess = new Chess();
  const first = chess.move('e4');
  const fenAfterFirst = chess.fen();
  const second = chess.move('e5');
  const fenAfterSecond = chess.fen();

  const game = Game.create(
    GameId.generate(),
    Player.create('white', 'w'),
    Player.create('black', 'b'),
    { timeControl: timeControl(1, 0) },
  );
  const past = new Date(Date.now() - 120_000);

  game.applyMove(
    Move.create({
      halfmove: 1,
      from: 'e2',
      to: 'e4',
      san: first.san,
      uci: 'e2e4',
      fenAfter: fenAfterFirst,
    }),
    FenString.create(fenAfterFirst),
    { kind: 'none' },
    { now: past },
  );
  game.applyMove(
    Move.create({
      halfmove: 2,
      from: 'e7',
      to: 'e5',
      san: second.san,
      uci: 'e7e5',
      fenAfter: fenAfterSecond,
    }),
    FenString.create(fenAfterSecond),
    { kind: 'none' },
    { now: new Date(past.getTime() + 1_000) },
  );

  return game;
}

function staleGame(): Game {
  const past = new Date(Date.now() - 61_000);
  return Game.restore(GameId.generate(), {
    whitePlayer: Player.create('white', 'w'),
    blackPlayer: Player.create('black', 'b'),
    fen: FenString.initial(),
    status: 'in_progress',
    turn: 'w',
    moves: [],
    winner: null,
    startedAt: past,
    lastMoveAt: past,
  });
}

describe('GameService', () => {
  it('creates a waiting game with the initial clock', async () => {
    const { service, repository } = setup();

    const game = await service.createGame('white', { timeControl: timeControl(3, 2) });

    expect(game.status).toBe('waiting');
    expect(game.whitePlayer.timeRemainingMs).toBe(180_000);
    expect(repository.saveCount).toBe(1);
  });

  it('seats black in a waiting game', async () => {
    const { service } = setup();
    const game = await service.createGame('white', { timeControl: timeControl(3, 2) });

    const joined = await service.joinGame(game.id, 'black');

    expect(joined.status).toBe('in_progress');
    expect(joined.blackPlayer?.userId).toBe('black');
    expect(joined.blackPlayer?.timeRemainingMs).toBe(180_000);
  });

  it('starts a game between two players with one save', async () => {
    const { service, repository } = setup();

    const game = await service.createGameBetween('white', 'black');

    expect(game.status).toBe('in_progress');
    expect(game.whitePlayer.userId).toBe('white');
    expect(game.blackPlayer?.userId).toBe('black');
    expect(repository.saveCount).toBe(1);
  });

  it('seats black and records the move with clocks', async () => {
    const { service, eventBus } = setup();
    const game = await started(service, { timeControl: timeControl(3, 2) });

    const updated = await service.makeMove(
      game.id,
      'white',
      { from: 'e2', to: 'e4' },
      { rttMs: 120 },
    );

    expect(updated.moves).toHaveLength(1);
    expect(updated.moves[0].san).toBe('e4');
    expect(updated.moves[0].uci).toBe('e2e4');
    expect(updated.moves[0].whiteTimeMs).toBe(182_000);
    expect(updated.turn).toBe('b');
    expect(eventBus.events.some((event) => event.constructor.name === 'MoveMadeEvent')).toBe(true);
  });

  it('rejects a move by the player who is not on turn', async () => {
    const { service } = setup();
    const game = await started(service);

    await expect(
      service.makeMove(game.id, 'black', { from: 'e7', to: 'e5' }),
    ).rejects.toBeInstanceOf(ForbiddenException);
  });

  it('ignores a repeated move message id', async () => {
    const { service, repository } = setup();
    const game = await started(service);
    const timing = { messageId: 'message-1' };

    await service.makeMove(game.id, 'white', { from: 'e2', to: 'e4' }, timing);
    const saves = repository.saveCount;
    const repeated = await service.makeMove(game.id, 'white', { from: 'e2', to: 'e4' }, timing);

    expect(repeated.moves).toHaveLength(1);
    expect(repository.saveCount).toBe(saves);
  });

  it('finishes the game when the clock runs out', async () => {
    const { service, repository } = setup();
    const game = agedGame();
    repository.game = game;

    const settled = await service.getGame(game.id);

    expect(settled.status).toBe('finished');
    expect(settled.winner).toBe('b');
    expect(settled.reason).toBe('timeout');
    expect(repository.saveCount).toBe(1);
  });

  it('auto aborts a game without moves after a minute', async () => {
    const { service, repository } = setup();
    const game = staleGame();
    repository.game = game;

    const aborted = await service.getGame(game.id);

    expect(aborted.status).toBe('finished');
    expect(aborted.reason).toBe('aborted');
    expect(repository.saveCount).toBe(1);
  });

  it('snapshots clocks and server time', async () => {
    const { service } = setup();
    const game = await started(service, { timeControl: timeControl(3, 2) });
    const now = new Date(game.lastMoveAt!.getTime() + 1_000);

    const snapshot = service.snapshot(game, now);

    expect(snapshot.serverTime).toBe(now);
    expect(snapshot.whiteTimeMs).toBe(180_000);
    expect(snapshot.blackTimeMs).toBe(180_000);
    expect(snapshot.isCheck).toBe(false);
  });

  it('snapshots a waiting game without a black clock', async () => {
    const { service } = setup();
    const game = await service.createGame('white', { timeControl: timeControl(3, 2) });

    const snapshot = service.snapshot(game);

    expect(snapshot.whiteTimeMs).toBe(180_000);
    expect(snapshot.blackTimeMs).toBeUndefined();
  });

  it('snapshots checkmate from the board', async () => {
    const { service } = setup();
    const game = await started(service);
    await service.makeMove(game.id, 'white', { from: 'f2', to: 'f3' });
    await service.makeMove(game.id, 'black', { from: 'e7', to: 'e5' });
    await service.makeMove(game.id, 'white', { from: 'g2', to: 'g4' });
    const finished = await service.makeMove(game.id, 'black', { from: 'd8', to: 'h4' });

    const snapshot = service.snapshot(finished);

    expect(snapshot.isCheck).toBe(true);
    expect(snapshot.isCheckmate).toBe(true);
    expect(snapshot.isDraw).toBe(false);
  });

  it('aborts before the second halfmove and rejects it after', async () => {
    const { service } = setup();
    const game = await started(service);
    await service.makeMove(game.id, 'white', { from: 'e2', to: 'e4' });

    expect((await service.abort(game.id, 'white')).reason).toBe('aborted');

    const second = await started(service);
    await service.makeMove(second.id, 'white', { from: 'e2', to: 'e4' });
    await service.makeMove(second.id, 'black', { from: 'e7', to: 'e5' });

    await expect(service.abort(second.id, 'white')).rejects.toBeInstanceOf(BadRequestException);
  });

  it('accepts a draw offered by the opponent', async () => {
    const { service } = setup();
    const game = await started(service);

    await service.offerDraw(game.id, 'white');
    const finished = await service.acceptDraw(game.id, 'black');

    expect(finished.status).toBe('finished');
    expect(finished.reason).toBe('draw_agreement');
  });

  it('declines a draw and keeps the game running', async () => {
    const { service } = setup();
    const game = await started(service);

    await service.offerDraw(game.id, 'white');
    const running = await service.declineDraw(game.id, 'black');

    expect(running.status).toBe('in_progress');
    expect(running.drawOffer).toBeUndefined();
  });

  it('does not let a stranger act on the game', async () => {
    const { service } = setup();
    const game = await started(service);

    await expect(service.offerDraw(game.id, 'stranger')).rejects.toBeInstanceOf(
      ForbiddenException,
    );
  });

  it('takes back one halfmove', async () => {
    const { service } = setup();
    const game = await started(service);
    await service.makeMove(game.id, 'white', { from: 'e2', to: 'e4' });

    await service.requestTakeback(game.id, 'white');
    const updated = await service.acceptTakeback(game.id, 'black');

    expect(updated.moves).toHaveLength(0);
    expect(updated.fen.value).toBe(FenString.INITIAL);
    expect(updated.turn).toBe('w');
  });

  it('returns not found for an unknown game id', async () => {
    const { service } = setup();

    await expect(service.getGame('not-a-uuid')).rejects.toBeInstanceOf(NotFoundException);
  });

  it('rejects a move with a stale halfmove or FEN', async () => {
    const { service } = setup();
    const game = await started(service);

    await expect(
      service.makeMove(game.id, 'white', { from: 'e2', to: 'e4' }, { halfmove: 2 }),
    ).rejects.toBeInstanceOf(BadRequestException);

    await expect(
      service.makeMove(
        game.id,
        'white',
        { from: 'e2', to: 'e4' },
        { fenBefore: 'stale-fen' },
      ),
    ).rejects.toBeInstanceOf(BadRequestException);
  });

  it('applies a repeated message id only once', async () => {
    const { service } = setup();
    const game = await started(service);
    const move = { from: 'e2', to: 'e4' } as const;

    await service.makeMove(game.id, 'white', move, {
      messageId: 'move-1',
      halfmove: 1,
      fenBefore: FenString.INITIAL,
    });
    const repeated = await service.makeMove(game.id, 'white', move, {
      messageId: 'move-1',
      halfmove: 1,
      fenBefore: FenString.INITIAL,
    });

    expect(repeated.moves).toHaveLength(1);
    expect(repeated.fen.value).not.toBe(FenString.INITIAL);
  });

  it('serializes concurrent commands for the same game', async () => {
    const repository = new ConcurrencyTrackingRepository();
    const service = new GameService(repository, new FakeEventBus());
    const game = await service.createGameBetween('white', 'black');
    repository.maxActiveFinds = 0;
    const move = { from: 'e2', to: 'e4' } as const;

    const results = await Promise.allSettled([
      service.makeMove(game.id, 'white', move, { messageId: 'm1' }),
      service.makeMove(game.id, 'white', move, { messageId: 'm1' }),
    ]);

    expect(results.every((result) => result.status === 'fulfilled')).toBe(true);
    expect(repository.maxActiveFinds).toBe(1);
    expect(repository.game!.moves).toHaveLength(1);
  });

  it('does not let a stranger replay somebody else\'s message id', async () => {
    const { service } = setup();
    const game = await started(service);
    await service.makeMove(game.id, 'white', { from: 'e2', to: 'e4' }, { messageId: 'secret' });

    await expect(
      service.makeMove(game.id, 'stranger', { from: 'e2', to: 'e4' }, { messageId: 'secret' }),
    ).rejects.toBeInstanceOf(ForbiddenException);
  });

  it('finishes on timeout when the mover\'s clock reaches zero', async () => {
    const { service, repository } = setup();
    const game = await started(service, { timeControl: timeControl(1, 0) });
    await service.makeMove(game.id, 'white', { from: 'e2', to: 'e4' });
    await service.makeMove(game.id, 'black', { from: 'e7', to: 'e5' });
    const expiredAt = new Date(repository.game!.lastMoveAt!.getTime() + 61_000);

    const finished = await service.makeMove(
      game.id,
      'white',
      { from: 'g1', to: 'f3' },
      { now: expiredAt },
    );

    expect(finished.status).toBe('finished');
    expect(finished.reason).toBe('timeout');
    expect(finished.winner).toBe('b');
    expect(finished.whitePlayer.timeRemainingMs).toBe(0);
  });

  it('does not grant an increment after the mover has flagged', async () => {
    const { service, repository } = setup();
    const game = await started(service, { timeControl: timeControl(1, 2) });
    await service.makeMove(game.id, 'white', { from: 'e2', to: 'e4' });
    await service.makeMove(game.id, 'black', { from: 'e7', to: 'e5' });
    const expiredAt = new Date(repository.game!.lastMoveAt!.getTime() + 63_000);

    const finished = await service.makeMove(
      game.id,
      'white',
      { from: 'g1', to: 'f3' },
      { now: expiredAt },
    );

    expect(finished.status).toBe('finished');
    expect(finished.reason).toBe('timeout');
    expect(finished.whitePlayer.timeRemainingMs).toBe(0);
  });
});
