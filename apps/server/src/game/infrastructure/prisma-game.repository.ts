import { Injectable } from '@nestjs/common';
import { Color, GameStatus, Winner } from '@chess/shared';

import { FenString, Game, GameId, IGameRepository, Move, MoveProps, Player } from '@/game/domain';
import { PrismaService } from '@/shared/infrastructure';

@Injectable()
export class PrismaGameRepository implements IGameRepository {
  constructor(private readonly prisma: PrismaService) {}

  public async findById(id: GameId): Promise<Game | null> {
    const record = await this.prisma.game.findUnique({
      where: { id: id.value },
    });

    if (!record) {
      return null;
    }

    const whitePlayer = Player.create(
      record.whitePlayerId,
      'w',
      record.whitePlayerTimeMs ?? undefined,
    );

    const blackPlayer = record.blackPlayerId
      ? Player.create(
          record.blackPlayerId,
          'b',
          record.blackPlayerTimeMs ?? undefined,
        )
      : undefined;

    const rawMoves = Array.isArray(record.moves) ? (record.moves as unknown as MoveProps[]) : [];
    const moves = rawMoves.map((m) => Move.create(m));

    return Game.restore(GameId.create(record.id), {
      whitePlayer,
      blackPlayer,
      fen: FenString.create(record.fen),
      status: record.status as GameStatus,
      turn: record.turn as Color,
      moves,
      winner: (record.winner as Winner) ?? null,
      startedAt: record.startedAt ?? undefined,
      finishedAt: record.finishedAt ?? undefined,
    });
  }

  public async save(game: Game): Promise<void> {
    const movesJson = game.moves.map((move) => ({
      from: move.from,
      to: move.to,
      promotion: move.promotion,
      san: move.san,
    }));

    await this.prisma.game.upsert({
      where: { id: game.id },
      create: {
        id: game.id,
        whitePlayerId: game.whitePlayer.userId,
        whitePlayerTimeMs: game.whitePlayer.timeRemainingMs,
        blackPlayerId: game.blackPlayer?.userId,
        blackPlayerTimeMs: game.blackPlayer?.timeRemainingMs,
        fen: game.fen.value,
        status: game.status,
        turn: game.turn,
        moves: movesJson,
        winner: game.winner ?? null,
        startedAt: game['props'].startedAt,
        finishedAt: game['props'].finishedAt,
      },
      update: {
        blackPlayerId: game.blackPlayer?.userId,
        blackPlayerTimeMs: game.blackPlayer?.timeRemainingMs,
        fen: game.fen.value,
        status: game.status,
        turn: game.turn,
        moves: movesJson,
        winner: game.winner ?? null,
        startedAt: game['props'].startedAt,
        finishedAt: game['props'].finishedAt,
      },
    });
  }
}

