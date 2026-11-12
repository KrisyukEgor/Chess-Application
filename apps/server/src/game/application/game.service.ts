import { Chess } from 'chess.js';
import { ChessMoveDto, Color, Reason } from '@chess/shared';
import { Inject, Injectable, NotFoundException, BadRequestException, ForbiddenException } from '@nestjs/common';

import { GAME_REPOSITORY } from '@/game/application/constants';
import { Game, GameId, FenString, Move, Player } from '@/game/domain';
import { IGameRepository } from '@/game/domain';
import { EVENT_BUS, IEventBus } from '@/shared/application';

@Injectable()
export class GameService {
  constructor(
    @Inject(GAME_REPOSITORY)
    private readonly gameRepository: IGameRepository,
    @Inject(EVENT_BUS)
    private readonly eventBus: IEventBus,
  ) {}

  public async createGame(userId: string, color: Color = 'w'): Promise<Game> {
    const gameId = GameId.generate();

    const player = Player.create(userId, color);
    const whitePlayer = color === 'w' ? player : undefined;
    const blackPlayer = color === 'b' ? player : undefined;

    if (!whitePlayer) {
      throw new BadRequestException('White player must be assigned on creation');
    }

    const game = Game.create(gameId, whitePlayer, blackPlayer);
    await this.gameRepository.save(game);
    return game;
  }

  public async joinGame(gameIdStr: string, userId: string): Promise<Game> {
    const game = await this.getGameOrThrow(gameIdStr);
    const player = Player.create(userId, 'b');
    game.joinBlack(player);
    await this.gameRepository.save(game);
    return game;
  }

  public async makeMove(gameIdStr: string, userId: string, moveDto: ChessMoveDto): Promise<Game> {
    const game = await this.getGameOrThrow(gameIdStr);

    if (game.status !== 'in_progress') {
      throw new BadRequestException(`Game is not in progress (status: ${game.status})`);
    }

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

    const move = Move.create({
      from: moveDto.from,
      to: moveDto.to,
      promotion: moveDto.promotion,
      san: result.san,
    });

    const isCheckmate = chess.isCheckmate();
    const isDraw = chess.isDraw();
    let drawReason: Reason = 'stalemate';

    if (isDraw) {
      if (chess.isStalemate()) drawReason = 'stalemate';
      else if (chess.isThreefoldRepetition()) drawReason = 'stalemate';
      else if (chess.isInsufficientMaterial()) drawReason = 'stalemate';
    }

    game.applyMove(move, FenString.create(chess.fen()), isCheckmate, isDraw, drawReason);
    await this.gameRepository.save(game);
    await this.eventBus.publishAll(game.domainEvents);
    game.clearEvents();
    return game;
  }

  public async resign(gameIdStr: string, userId: string): Promise<Game> {
    const game = await this.getGameOrThrow(gameIdStr);

    let color: Color;
    if (game.whitePlayer.userId === userId) {
      color = 'w';
    } else if (game.blackPlayer?.userId === userId) {
      color = 'b';
    } else {
      throw new ForbiddenException('User is not a player in this game');
    }

    game.resign(color);
    await this.gameRepository.save(game);
    await this.eventBus.publishAll(game.domainEvents);
    game.clearEvents();
    return game;
  }

  public async getGame(gameIdStr: string): Promise<Game> {
    return this.getGameOrThrow(gameIdStr);
  }

  private async getGameOrThrow(gameIdStr: string): Promise<Game> {
    const gameId = GameId.create(gameIdStr);
    const game = await this.gameRepository.findById(gameId);
    if (!game) {
      throw new NotFoundException(`Game not found: ${gameIdStr}`);
    }
    return game;
  }
}
