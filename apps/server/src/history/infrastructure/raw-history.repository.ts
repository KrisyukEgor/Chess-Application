import type { Color, GameStatus, MoveDto, Reason, TimeControlDto, Winner } from '@chess/shared';
import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';

import { HistoryRecord, IHistoryRepository } from '@/history/domain';
import { PrismaService } from '@/shared/infrastructure';

type GameRow = {
  id: string;
  whitePlayerId: string;
  blackPlayerId: string | null;
  fen: string;
  status: string;
  turn: string;
  moves: unknown;
  winner: string | null;
  reason: string | null;
  timeControlMinutes: number | null;
  timeControlIncrementSeconds: number | null;
  whitePlayerTimeMs: number | null;
  blackPlayerTimeMs: number | null;
  startedAt: Date | null;
  finishedAt: Date | null;
  isImported: boolean;
  importedById: string | null;
  importBatchId: string | null;
  importedAt: Date | null;
  whiteName: string | null;
  blackName: string | null;
  initialFen: string | null;
};

const GAME_COLUMNS = Prisma.sql`
  id,
  white_player_id AS "whitePlayerId",
  black_player_id AS "blackPlayerId",
  fen,
  status,
  turn,
  moves,
  winner,
  reason,
  time_control_minutes AS "timeControlMinutes",
  time_control_increment_seconds AS "timeControlIncrementSeconds",
  white_player_time_ms AS "whitePlayerTimeMs",
  black_player_time_ms AS "blackPlayerTimeMs",
  started_at AS "startedAt",
  finished_at AS "finishedAt",
  is_imported AS "isImported",
  imported_by_id AS "importedById",
  import_batch_id AS "importBatchId",
  imported_at AS "importedAt",
  white_name AS "whiteName",
  black_name AS "blackName",
  initial_fen AS "initialFen"
`;

@Injectable()
export class RawHistoryRepository implements IHistoryRepository {
  constructor(private readonly prisma: PrismaService) {}

  public async findByPlayer(userId: string): Promise<HistoryRecord[]> {
    const rows = await this.prisma.$queryRaw<GameRow[]>(Prisma.sql`
      SELECT ${GAME_COLUMNS}
      FROM games
      WHERE white_player_id = ${userId}
        OR black_player_id = ${userId}
        OR (imported_by_id = ${userId} AND is_imported = TRUE)
      ORDER BY started_at DESC
    `);
    return rows.map((row) => this.toRecord(row));
  }

  public async findById(id: string): Promise<HistoryRecord | null> {
    const rows = await this.prisma.$queryRaw<GameRow[]>(Prisma.sql`
      SELECT ${GAME_COLUMNS}
      FROM games
      WHERE id = ${id}
      LIMIT 1
    `);
    return rows[0] ? this.toRecord(rows[0]) : null;
  }

  public async countImported(userId: string): Promise<number> {
    const rows = await this.prisma.$queryRaw<{ count: number }[]>(Prisma.sql`
      SELECT COUNT(*)::int AS count
      FROM games
      WHERE imported_by_id = ${userId} AND is_imported = TRUE
    `);
    return rows[0]?.count ?? 0;
  }

  public async countImportedBatchesSince(userId: string, since: Date): Promise<number> {
    const rows = await this.prisma.$queryRaw<{ count: number }[]>(Prisma.sql`
      SELECT COUNT(DISTINCT import_batch_id)::int AS count
      FROM games
      WHERE imported_by_id = ${userId}
        AND is_imported = TRUE
        AND import_batch_id IS NOT NULL
        AND imported_at >= ${since}
    `);
    return rows[0]?.count ?? 0;
  }

  public async saveImported(records: HistoryRecord[]): Promise<void> {
    if (records.length === 0) return;

    await this.prisma.$executeRaw(Prisma.sql`
      INSERT INTO games (
        id, white_player_id, black_player_id, fen, status, turn, moves,
        winner, reason, time_control_minutes, time_control_increment_seconds,
        white_player_time_ms, black_player_time_ms, started_at, finished_at,
        is_imported, imported_by_id, import_batch_id, imported_at,
        white_name, black_name, initial_fen
      ) VALUES ${Prisma.join(
        records.map(
          (record) => Prisma.sql`(
            ${record.id},
            ${record.whitePlayerId},
            ${record.blackPlayerId ?? null},
            ${record.fen},
            ${record.status},
            ${record.turn},
            ${JSON.stringify(record.moves) ?? '[]'}::jsonb,
            ${record.winner ?? null},
            ${record.reason ?? null},
            ${record.timeControl?.minutes ?? null},
            ${record.timeControl?.incrementSeconds ?? null},
            ${record.whiteTimeMs ?? null},
            ${record.blackTimeMs ?? null},
            ${record.startedAt ?? null},
            ${record.finishedAt ?? null},
            ${record.isImported ?? false},
            ${record.importedById ?? null},
            ${record.importBatchId ?? null},
            ${record.importedAt ?? new Date()},
            ${record.whiteName ?? null},
            ${record.blackName ?? null},
            ${record.initialFen ?? null}
          )`,
        ),
      )}
    `);
  }

  private toRecord(row: GameRow): HistoryRecord {
    const timeControl: TimeControlDto | undefined =
      row.timeControlMinutes !== null && row.timeControlIncrementSeconds !== null
        ? {
            minutes: row.timeControlMinutes,
            incrementSeconds: row.timeControlIncrementSeconds,
          }
        : undefined;

    return {
      id: row.id,
      whitePlayerId: row.whitePlayerId,
      blackPlayerId: row.blackPlayerId ?? undefined,
      fen: row.fen,
      status: row.status as GameStatus,
      turn: row.turn as Color,
      moves: (Array.isArray(row.moves) ? row.moves : []) as MoveDto[],
      winner: (row.winner as Winner) ?? null,
      reason: (row.reason as Reason) ?? undefined,
      timeControl,
      whiteTimeMs: row.whitePlayerTimeMs ?? undefined,
      blackTimeMs: row.blackPlayerTimeMs ?? undefined,
      startedAt: row.startedAt ?? undefined,
      finishedAt: row.finishedAt ?? undefined,
      isImported: row.isImported,
      importedById: row.importedById ?? undefined,
      importBatchId: row.importBatchId ?? undefined,
      importedAt: row.importedAt ?? undefined,
      whiteName: row.whiteName ?? undefined,
      blackName: row.blackName ?? undefined,
      initialFen: row.initialFen ?? undefined,
    };
  }
}
