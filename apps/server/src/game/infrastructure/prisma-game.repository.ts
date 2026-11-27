import { Color, GameStatus, MoveDto, Reason, Winner } from '@chess/shared';
import { Injectable } from '@nestjs/common';

import {
  DrawOffer,
  FenString,
  Game,
  GameId,
  IGameRepository,
  Move,
  Player,
  TakebackRequest,
  TimeControl,
} from '@/game/domain';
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

    const rawMoves = Array.isArray(record.moves) ? (record.moves as unknown as MoveDto[]) : [];
    const moves = rawMoves.map((m) => Move.create(m));

    const whitePlayer = Player.create(
      record.whitePlayerId,
      'w',
      record.whitePlayerTimeMs ?? undefined,
      moves.length >= 1,
    );

    const blackPlayer = record.blackPlayerId
      ? Player.create(
          record.blackPlayerId,
          'b',
          record.blackPlayerTimeMs ?? undefined,
          moves.length >= 2,
        )
      : undefined;

    return Game.restore(GameId.create(record.id), {
      whitePlayer,
      blackPlayer,
      fen: FenString.create(record.fen),
      status: record.status as GameStatus,
      turn: record.turn as Color,
      moves,
      winner: (record.winner as Winner) ?? null,
      reason: (record.reason as Reason) ?? undefined,
      timeControl: this.restoreTimeControl(record),
      rated: record.rated,
      lastMoveAt: record.lastMoveAt ?? record.startedAt ?? undefined,
      drawOffer: this.restoreDrawOffer(record.drawOfferBy, record.drawOfferPlayerMoves),
      lastDrawOffer: this.restoreDrawOffer(
        record.lastDrawOfferBy,
        record.lastDrawOfferPlayerMoves,
      ),
      takebackRequest: this.restoreTakebackRequest(record.takebackBy, record.takebackPlies),
      processedMessageIds: record.processedMessageIds,
      startedAt: record.startedAt ?? undefined,
      finishedAt: record.finishedAt ?? undefined,
    });
  }

  public async save(game: Game): Promise<void> {
    const record = this.toRecord(game);

    await this.prisma.game.upsert({
      where: { id: game.id },
      create: { id: game.id, ...record },
      update: record,
    });
  }

  private restoreTimeControl(record: {
    timeControlMinutes: number | null;
    timeControlIncrementSeconds: number | null;
  }): TimeControl | undefined {
    if (record.timeControlMinutes === null || record.timeControlIncrementSeconds === null) {
      return undefined;
    }
    return TimeControl.create({
      minutes: record.timeControlMinutes,
      incrementSeconds: record.timeControlIncrementSeconds,
    });
  }

  private restoreTakebackRequest(
    by: string | null,
    plies: number | null,
  ): TakebackRequest | undefined {
    if (!by || plies === null) {
      return undefined;
    }
    return { by: by as Color, plies };
  }

  private restoreDrawOffer(by: string | null, playerMoves: number | null): DrawOffer | undefined {
    if (!by || playerMoves === null) {
      return undefined;
    }
    return { by: by as Color, playerMoves };
  }

  private toRecord(game: Game) {
    const moves = game.moves.map((move) => ({
      halfmove: move.halfmove,
      from: move.from,
      to: move.to,
      promotion: move.promotion,
      san: move.san,
      uci: move.uci,
      fenAfter: move.fenAfter,
      whiteTimeMs: move.whiteTimeMs,
      blackTimeMs: move.blackTimeMs,
    }));

    return {
      whitePlayerId: game.whitePlayer.userId,
      whitePlayerTimeMs: game.whitePlayer.timeRemainingMs ?? null,
      blackPlayerId: game.blackPlayer?.userId ?? null,
      blackPlayerTimeMs: game.blackPlayer?.timeRemainingMs ?? null,
      fen: game.fen.value,
      status: game.status,
      turn: game.turn,
      moves,
      winner: game.winner ?? null,
      reason: game.reason ?? null,
      rated: game.rated,
      timeControlMinutes: game.timeControl?.minutes ?? null,
      timeControlIncrementSeconds: game.timeControl?.incrementSeconds ?? null,
      lastMoveAt: game.lastMoveAt ?? null,
      drawOfferBy: game.drawOffer?.by ?? null,
      drawOfferPlayerMoves: game.drawOffer?.playerMoves ?? null,
      lastDrawOfferBy: game.lastDrawOffer?.by ?? null,
      lastDrawOfferPlayerMoves: game.lastDrawOffer?.playerMoves ?? null,
      takebackBy: game.takebackRequest?.by ?? null,
      takebackPlies: game.takebackRequest?.plies ?? null,
      processedMessageIds: game.processedMessageIds,
      startedAt: game.startedAt ?? null,
      finishedAt: game.finishedAt ?? null,
    };
  }
}
