import { ChessMoveDto, Color, DrawReason } from '@chess/shared';
import {
  BadRequestException,
  ForbiddenException,
  Inject,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Chess } from 'chess.js';

import { GAME_REPOSITORY } from '@/game/application/constants';
import {
  FenString,
  Game,
  GameCreationOptions,
  GameId,
  IGameRepository,
  Move,
  MoveOutcome,
  Player,
} from '@/game/domain';
import { DrawOfferedEvent, TakebackRequestedEvent } from '@/game/domain/events';
import { EVENT_BUS, IEventBus } from '@/shared/application';

import { GameSnapshot, MoveTiming } from './game.types';

@Injectable()
export class GameService {
  private readonly gameLocks = new Map<string, Promise<void>>();

  constructor(
    @Inject(GAME_REPOSITORY)
    private readonly gameRepository: IGameRepository,
    @Inject(EVENT_BUS)
    private readonly eventBus: IEventBus,
  ) {}

  public async createGame(
    userId: string,
    options: GameCreationOptions = {},
  ): Promise<Game> {
    const game = Game.create(
      GameId.generate(),
      Player.create(userId, 'w'),
      undefined,
      options,
    );
    await this.commit(game);
    return game;
  }

  public async createGameBetween(
    whiteUserId: string,
    blackUserId: string,
    options: GameCreationOptions = {},
  ): Promise<Game> {
    const game = Game.create(
      GameId.generate(),
      Player.create(whiteUserId, 'w'),
      Player.create(blackUserId, 'b'),
      options,
    );
    await this.commit(game);
    return game;
  }

  public async joinGame(gameIdStr: string, userId: string): Promise<Game> {
    return this.withGameLock(gameIdStr, async () => {
      const game = await this.loadGame(gameIdStr);
      this.runDomain(() => game.joinBlack(Player.create(userId, 'b')));
      await this.commit(game);
      return game;
    });
  }

  public makeMove(
    gameIdStr: string,
    userId: string,
    moveDto: ChessMoveDto,
    timing: MoveTiming = {},
  ): Promise<Game> {
    return this.withGameLock(gameIdStr, () =>
      this.applyMove(gameIdStr, userId, moveDto, timing),
    );
  }

  private async applyMove(
    gameIdStr: string,
    userId: string,
    moveDto: ChessMoveDto,
    timing: MoveTiming,
  ): Promise<Game> {
    const game = await this.loadGame(gameIdStr);
    this.playerColor(game, userId);

    if (timing.messageId && game.hasProcessedMessage(timing.messageId)) {
      return game;
    }

    if (timing.halfmove !== undefined && timing.halfmove !== game.moves.length + 1) {
      throw new BadRequestException('Move halfmove does not match the game state');
    }
    if (timing.fenBefore !== undefined && timing.fenBefore !== game.fen.value) {
      throw new BadRequestException('Move FEN does not match the game state');
    }

    this.ensureInProgress(game);

    const activePlayer = game.turn === 'w' ? game.whitePlayer : game.blackPlayer;
    if (!activePlayer || activePlayer.userId !== userId) {
      throw new ForbiddenException('It is not your turn');
    }

    const moverColor = game.turn;
    const chess = new Chess(game.fen.value);
    let result;
    try {
      result = chess.move({
        from: moveDto.from,
        to: moveDto.to,
        promotion: moveDto.promotion,
      });
    } catch {
      throw new BadRequestException('Illegal move');
    }

    if (!result) {
      throw new BadRequestException('Illegal move');
    }

    const nextFen = chess.fen();
    const move = Move.create({
      halfmove: game.moves.length + 1,
      from: moveDto.from,
      to: moveDto.to,
      promotion: moveDto.promotion,
      san: result.san,
      uci: result.lan,
      fenAfter: nextFen,
    });

    this.runDomain(() =>
      game.applyMove(move, FenString.create(nextFen), this.resolveOutcome(chess), {
        rttMs: timing.rttMs,
        now: timing.now,
      }),
    );

    if (game.status === 'in_progress' && game.timeControl && game.remainingMs(moverColor) === 0) {
      game.finishOnTime(moverColor, chess.isInsufficientMaterial());
    }

    if (timing.messageId) {
      game.markMessageProcessed(timing.messageId);
    }
    await this.commit(game);
    return game;
  }

  public resign(gameIdStr: string, userId: string): Promise<Game> {
    return this.actAsPlayer(gameIdStr, userId, (game, color) => game.resign(color));
  }

  public abort(gameIdStr: string, userId: string): Promise<Game> {
    return this.actAsPlayer(gameIdStr, userId, (game) => game.abort());
  }

  public async offerDraw(gameIdStr: string, userId: string): Promise<Game> {
    const game = await this.actAsPlayer(gameIdStr, userId, (item, color) => item.offerDraw(color));
    const opponent =
      game.whitePlayer.userId === userId
        ? game.blackPlayer?.userId
        : game.whitePlayer.userId;
    if (opponent) {
      await this.eventBus.publish(new DrawOfferedEvent(game.id, opponent));
    }
    return game;
  }

  public acceptDraw(gameIdStr: string, userId: string): Promise<Game> {
    return this.actAsPlayer(gameIdStr, userId, (game, color) => game.acceptDraw(color));
  }

  public declineDraw(gameIdStr: string, userId: string): Promise<Game> {
    return this.actAsPlayer(gameIdStr, userId, (game, color) => game.declineDraw(color));
  }

  public async requestTakeback(gameIdStr: string, userId: string): Promise<Game> {
    const game = await this.actAsPlayer(gameIdStr, userId, (item, color) =>
      item.requestTakeback(color),
    );
    const opponent =
      game.whitePlayer.userId === userId
        ? game.blackPlayer?.userId
        : game.whitePlayer.userId;
    if (opponent) {
      await this.eventBus.publish(new TakebackRequestedEvent(game.id, opponent));
    }
    return game;
  }

  public acceptTakeback(gameIdStr: string, userId: string): Promise<Game> {
    return this.actAsPlayer(gameIdStr, userId, (game, color) => game.acceptTakeback(color));
  }

  public declineTakeback(gameIdStr: string, userId: string): Promise<Game> {
    return this.actAsPlayer(gameIdStr, userId, (game, color) => game.declineTakeback(color));
  }

  public async getGame(gameIdStr: string): Promise<Game> {
    return this.withGameLock(gameIdStr, () => this.loadGame(gameIdStr));
  }

  public snapshot(game: Game, now: Date = new Date()): GameSnapshot {
    const chess = new Chess(game.fen.value);

    return {
      game,
      isCheck: chess.isCheck(),
      isCheckmate: chess.isCheckmate(),
      isDraw: chess.isDraw(),
      whiteTimeMs: game.remainingMs('w', now),
      blackTimeMs: game.blackPlayer ? game.remainingMs('b', now) : undefined,
      serverTime: now,
    };
  }

  private async actAsPlayer(
    gameIdStr: string,
    userId: string,
    action: (game: Game, color: Color) => void,
  ): Promise<Game> {
    return this.withGameLock(gameIdStr, async () => {
      const game = await this.loadGame(gameIdStr);
      const color = this.playerColor(game, userId);

      this.runDomain(() => action(game, color));
      await this.commit(game);
      return game;
    });
  }

  private async loadGame(gameIdStr: string): Promise<Game> {
    const game = await this.getGameOrThrow(gameIdStr);
    if (this.settle(game)) {
      await this.commit(game);
    }
    return game;
  }

  // shortcut: только один инстанс процесса, при нескольких инстансах нужен распределённый lock
  private async withGameLock<T>(gameId: string, action: () => Promise<T>): Promise<T> {
    const previous = this.gameLocks.get(gameId) ?? Promise.resolve();
    let release!: () => void;
    const gate = new Promise<void>((resolve) => {
      release = resolve;
    });
    const tail = previous.then(() => gate);
    this.gameLocks.set(gameId, tail);

    await previous;
    try {
      return await action();
    } finally {
      release();
      if (this.gameLocks.get(gameId) === tail) {
        void tail.then(() => {
          if (this.gameLocks.get(gameId) === tail) {
            this.gameLocks.delete(gameId);
          }
        });
      }
    }
  }

  private async commit(game: Game): Promise<void> {
    await this.gameRepository.save(game);
    await this.eventBus.publishAll(game.domainEvents);
    game.clearEvents();
  }

  private async getGameOrThrow(gameIdStr: string): Promise<Game> {
    let gameId: GameId;
    try {
      gameId = GameId.create(gameIdStr);
    } catch {
      throw new NotFoundException(`Game not found: ${gameIdStr}`);
    }

    const game = await this.gameRepository.findById(gameId);
    if (!game) {
      throw new NotFoundException(`Game not found: ${gameIdStr}`);
    }
    return game;
  }

  private settle(game: Game): boolean {
    if (game.status !== 'in_progress') {
      return false;
    }
    if (game.autoAbort()) {
      return true;
    }
    if (!game.timeControl || game.remainingMs(game.turn) !== 0) {
      return false;
    }

    game.finishOnTime(game.turn, new Chess(game.fen.value).isInsufficientMaterial());
    return true;
  }

  private playerColor(game: Game, userId: string): Color {
    if (game.whitePlayer.userId === userId) {
      return 'w';
    }
    if (game.blackPlayer?.userId === userId) {
      return 'b';
    }
    throw new ForbiddenException('User is not a player in this game');
  }

  private ensureInProgress(game: Game): void {
    if (game.status !== 'in_progress') {
      throw new BadRequestException(`Game is not in progress (status: ${game.status})`);
    }
  }

  private runDomain<T>(action: () => T): T {
    try {
      return action();
    } catch (error) {
      if (
        error instanceof BadRequestException ||
        error instanceof ForbiddenException ||
        error instanceof NotFoundException
      ) {
        throw error;
      }
      throw new BadRequestException(
        error instanceof Error ? error.message : 'Invalid game action',
      );
    }
  }

  private resolveOutcome(chess: Chess): MoveOutcome {
    if (chess.isCheckmate()) {
      return { kind: 'checkmate' };
    }
    if (!chess.isDraw()) {
      return { kind: 'none' };
    }
    return { kind: 'draw', reason: this.resolveDrawReason(chess) };
  }

  private resolveDrawReason(chess: Chess): DrawReason {
    if (chess.isStalemate()) {
      return 'stalemate';
    }
    if (chess.isThreefoldRepetition()) {
      return 'repetition';
    }
    if (chess.isInsufficientMaterial()) {
      return 'insufficient_material';
    }
    return 'fifty_moves';
  }
}
