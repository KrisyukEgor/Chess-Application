import { Color, GameStatus, MoveDto, Reason, TimeControlDto, Winner } from '@chess/shared';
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

@Injectable()
export class PrismaHistoryRepository implements IHistoryRepository {
  constructor(private readonly prisma: PrismaService) {}

  public async findByPlayer(userId: string): Promise<HistoryRecord[]> {
    const rows = await this.prisma.game.findMany({
      where: {
        OR: [
          { whitePlayerId: userId },
          { blackPlayerId: userId },
          { importedById: userId, isImported: true },
        ],
      },
      orderBy: { startedAt: 'desc' },
    });
    return rows.map((row) => this.toRecord(row as GameRow));
  }

  public async findById(id: string): Promise<HistoryRecord | null> {
    const row = await this.prisma.game.findUnique({ where: { id } });
    return row ? this.toRecord(row as GameRow) : null;
  }

  public async countImported(userId: string): Promise<number> {
    return this.prisma.game.count({ where: { importedById: userId, isImported: true } });
  }

  public async countImportedBatchesSince(userId: string, since: Date): Promise<number> {
    const batches = await this.prisma.game.groupBy({
      by: ['importBatchId'],
      where: {
        importedById: userId,
        isImported: true,
        importBatchId: { not: null },
        importedAt: { gte: since },
      },
    });
    return batches.length;
  }

  public async saveImported(records: HistoryRecord[]): Promise<void> {
    await this.prisma.game.createMany({ data: records.map((record) => this.toData(record)) });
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

  private toData(record: HistoryRecord) {
    return {
      id: record.id,
      whitePlayerId: record.whitePlayerId,
      blackPlayerId: record.blackPlayerId ?? null,
      fen: record.fen,
      status: record.status,
      turn: record.turn,
      moves: record.moves as unknown as Prisma.InputJsonValue,
      winner: record.winner,
      reason: record.reason ?? null,
      timeControlMinutes: record.timeControl?.minutes ?? null,
      timeControlIncrementSeconds: record.timeControl?.incrementSeconds ?? null,
      whitePlayerTimeMs: record.whiteTimeMs ?? null,
      blackPlayerTimeMs: record.blackTimeMs ?? null,
      startedAt: record.startedAt ?? null,
      finishedAt: record.finishedAt ?? null,
      isImported: record.isImported ?? false,
      importedById: record.importedById ?? null,
      importBatchId: record.importBatchId ?? null,
      importedAt: record.importedAt ?? new Date(),
      whiteName: record.whiteName ?? null,
      blackName: record.blackName ?? null,
      initialFen: record.initialFen ?? null,
    };
  }
}
