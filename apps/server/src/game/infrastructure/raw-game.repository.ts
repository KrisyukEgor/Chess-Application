import { Color, GameStatus, MoveDto, Reason, Winner } from '@chess/shared';
import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';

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

interface GameRow {
  id: string;
  white_player_id: string;
  white_player_time_ms: number | null;
  black_player_id: string | null;
  black_player_time_ms: number | null;
  fen: string;
  status: string;
  turn: string;
  moves: unknown;
  winner: string | null;
  reason: string | null;
  time_control_minutes: number | null;
  time_control_increment_seconds: number | null;
  last_move_at: Date | null;
  draw_offer_by: string | null;
  draw_offer_player_moves: number | null;
  last_draw_offer_by: string | null;
  last_draw_offer_player_moves: number | null;
  takeback_by: string | null;
  takeback_plies: number | null;
  processed_message_ids: string[];
  started_at: Date | null;
  finished_at: Date | null;
}

@Injectable()
export class RawGameRepository implements IGameRepository {
  constructor(private readonly prisma: PrismaService) {}

  public async findById(id: GameId): Promise<Game | null> {
    const rows = await this.prisma.$queryRaw<GameRow[]>(Prisma.sql`
      SELECT
        id,
        white_player_id,
        white_player_time_ms,
        black_player_id,
        black_player_time_ms,
        fen,
        status,
        turn,
        moves,
        winner,
        reason,
        time_control_minutes,
        time_control_increment_seconds,
        last_move_at,
        draw_offer_by,
        draw_offer_player_moves,
        last_draw_offer_by,
        last_draw_offer_player_moves,
        takeback_by,
        takeback_plies,
        processed_message_ids,
        started_at,
        finished_at
      FROM games
      WHERE id = ${id.value}
    `);

    const record = rows[0];
    if (!record) {
      return null;
    }

    const rawMoves = Array.isArray(record.moves) ? (record.moves as MoveDto[]) : [];
    const moves = rawMoves.map((move) => Move.create(move));

    const whitePlayer = Player.create(
      record.white_player_id,
      'w',
      record.white_player_time_ms ?? undefined,
      moves.length >= 1,
    );

    const blackPlayer = record.black_player_id
      ? Player.create(
          record.black_player_id,
          'b',
          record.black_player_time_ms ?? undefined,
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
      lastMoveAt: record.last_move_at ?? record.started_at ?? undefined,
      drawOffer: this.restoreDrawOffer(record.draw_offer_by, record.draw_offer_player_moves),
      lastDrawOffer: this.restoreDrawOffer(
        record.last_draw_offer_by,
        record.last_draw_offer_player_moves,
      ),
      takebackRequest: this.restoreTakebackRequest(record.takeback_by, record.takeback_plies),
      processedMessageIds: record.processed_message_ids,
      startedAt: record.started_at ?? undefined,
      finishedAt: record.finished_at ?? undefined,
    });
  }

  public async save(game: Game): Promise<void> {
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

    await this.prisma.$executeRaw(Prisma.sql`
      INSERT INTO games (
        id,
        white_player_id,
        white_player_time_ms,
        black_player_id,
        black_player_time_ms,
        fen,
        status,
        turn,
        moves,
        winner,
        reason,
        time_control_minutes,
        time_control_increment_seconds,
        last_move_at,
        draw_offer_by,
        draw_offer_player_moves,
        last_draw_offer_by,
        last_draw_offer_player_moves,
        takeback_by,
        takeback_plies,
        processed_message_ids,
        started_at,
        finished_at
      ) VALUES (
        ${game.id},
        ${game.whitePlayer.userId},
        ${game.whitePlayer.timeRemainingMs ?? null},
        ${game.blackPlayer?.userId ?? null},
        ${game.blackPlayer?.timeRemainingMs ?? null},
        ${game.fen.value},
        ${game.status},
        ${game.turn},
        ${JSON.stringify(moves)}::jsonb,
        ${game.winner ?? null},
        ${game.reason ?? null},
        ${game.timeControl?.minutes ?? null},
        ${game.timeControl?.incrementSeconds ?? null},
        ${game.lastMoveAt ?? null},
        ${game.drawOffer?.by ?? null},
        ${game.drawOffer?.playerMoves ?? null},
        ${game.lastDrawOffer?.by ?? null},
        ${game.lastDrawOffer?.playerMoves ?? null},
        ${game.takebackRequest?.by ?? null},
        ${game.takebackRequest?.plies ?? null},
        ${game.processedMessageIds},
        ${game.startedAt ?? null},
        ${game.finishedAt ?? null}
      )
      ON CONFLICT (id) DO UPDATE SET
        white_player_id = EXCLUDED.white_player_id,
        white_player_time_ms = EXCLUDED.white_player_time_ms,
        black_player_id = EXCLUDED.black_player_id,
        black_player_time_ms = EXCLUDED.black_player_time_ms,
        fen = EXCLUDED.fen,
        status = EXCLUDED.status,
        turn = EXCLUDED.turn,
        moves = EXCLUDED.moves,
        winner = EXCLUDED.winner,
        reason = EXCLUDED.reason,
        time_control_minutes = EXCLUDED.time_control_minutes,
        time_control_increment_seconds = EXCLUDED.time_control_increment_seconds,
        last_move_at = EXCLUDED.last_move_at,
        draw_offer_by = EXCLUDED.draw_offer_by,
        draw_offer_player_moves = EXCLUDED.draw_offer_player_moves,
        last_draw_offer_by = EXCLUDED.last_draw_offer_by,
        last_draw_offer_player_moves = EXCLUDED.last_draw_offer_player_moves,
        takeback_by = EXCLUDED.takeback_by,
        takeback_plies = EXCLUDED.takeback_plies,
        processed_message_ids = EXCLUDED.processed_message_ids,
        started_at = EXCLUDED.started_at,
        finished_at = EXCLUDED.finished_at
    `);
  }

  private restoreTimeControl(record: {
    time_control_minutes: number | null;
    time_control_increment_seconds: number | null;
  }): TimeControl | undefined {
    if (
      record.time_control_minutes === null ||
      record.time_control_increment_seconds === null
    ) {
      return undefined;
    }
    return TimeControl.create({
      minutes: record.time_control_minutes,
      incrementSeconds: record.time_control_increment_seconds,
    });
  }

  private restoreTakebackRequest(by: string | null, plies: number | null): TakebackRequest | undefined {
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
}
