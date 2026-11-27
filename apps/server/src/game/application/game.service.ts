import { ChessMoveDto, Color, DrawReason } from '@chess/shared';
import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Inject,
  Injectable,
  NotFoundException,
  Optional,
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
import { ABANDONMENT_MS } from '@/game/domain/constants';
import { EVENT_BUS, IEventBus, REDIS_SERVICE } from '@/shared/application';
import type { RedisService } from '@/shared/infrastructure/redis.service';

import { MOVE_LOCK_TTL_MS } from './constants';
import { GameSnapshot, MoveTiming } from './game.types';
import { PresenceService } from './presence.service';

@Injectable()
export class GameService {
  constructor(
    @Inject(GAME_REPOSITORY)
    private readonly gameRepository: IGameRepository,
    @Inject(EVENT_BUS)
    private readonly eventBus: IEventBus,
    @Optional() @Inject(REDIS_SERVICE) private readonly redis?: RedisService,
    @Optional() private readonly presence?: PresenceService,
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
    const game = await this.getGame(gameIdStr);
    this.runDomain(() => game.joinBlack(Player.create(userId, 'b')));
    await this.commit(game);
    return game;
  }

  public async makeMove(
    gameIdStr: string,
    userId: string,
    moveDto: ChessMoveDto,
    timing: MoveTiming = {},
  ): Promise<Game> {
    const lockKey = `game:lock:${gameIdStr}`;
    const acquired = this.redis
      ? await this.redis.setNx(lockKey, userId, MOVE_LOCK_TTL_MS)
      : true;
    if (!acquired) {
      throw new ConflictException('Another move is being processed');
    }

    try {
      return await this.applyMove(gameIdStr, userId, moveDto, timing);
    } finally {
      if (this.redis) {
        await this.redis.del(lockKey);
      }
    }
  }

  private async applyMove(
    gameIdStr: string,
    userId: string,
    moveDto: ChessMoveDto,
    timing: MoveTiming,
  ): Promise<Game> {
    const game = await this.getGame(gameIdStr);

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
      }),
    );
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

  public async claimAbandonment(gameIdStr: string, userId: string): Promise<Game> {
    const game = await this.getGame(gameIdStr);
    const color = this.playerColor(game, userId);
    const opponentId = color === 'w' ? game.blackPlayer?.userId : game.whitePlayer.userId;

    if (!opponentId) {
      throw new BadRequestException('Game has no opponent');
    }
    if (this.presence) {
      if (await this.presence.hasConnection(game.id, opponentId)) {
        throw new BadRequestException('Opponent is still connected');
      }
      if (
        Date.now() - (await this.presence.lastSeen(game.id, opponentId)) < ABANDONMENT_MS
      ) {
        throw new BadRequestException('Opponent has not been disconnected long enough');
      }
    }

    this.runDomain(() => game.claimAbandonment(color));
    await this.commit(game);
    return game;
  }

  public offerDraw(gameIdStr: string, userId: string): Promise<Game> {
    return this.actAsPlayer(gameIdStr, userId, (game, color) => game.offerDraw(color));
  }

  public acceptDraw(gameIdStr: string, userId: string): Promise<Game> {
    return this.actAsPlayer(gameIdStr, userId, (game, color) => game.acceptDraw(color));
  }

  public declineDraw(gameIdStr: string, userId: string): Promise<Game> {
    return this.actAsPlayer(gameIdStr, userId, (game, color) => game.declineDraw(color));
  }

  public requestTakeback(gameIdStr: string, userId: string): Promise<Game> {
    return this.actAsPlayer(gameIdStr, userId, (game, color) => game.requestTakeback(color));
  }

  public acceptTakeback(gameIdStr: string, userId: string): Promise<Game> {
    return this.actAsPlayer(gameIdStr, userId, (game, color) => game.acceptTakeback(color));
  }

  public declineTakeback(gameIdStr: string, userId: string): Promise<Game> {
    return this.actAsPlayer(gameIdStr, userId, (game, color) => game.declineTakeback(color));
  }

  public async getGame(gameIdStr: string): Promise<Game> {
    const game = await this.getGameOrThrow(gameIdStr);
    if (this.settle(game)) {
      await this.commit(game);
    }
    return game;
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
    const game = await this.getGame(gameIdStr);
    const color = this.playerColor(game, userId);

    this.runDomain(() => action(game, color));
    await this.commit(game);
    return game;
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
