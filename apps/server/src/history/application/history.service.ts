import { randomUUID } from 'node:crypto';

import type { GameImportResultDto } from '@chess/shared';
import { BadRequestException, Inject, Injectable, NotFoundException } from '@nestjs/common';

import { classifyCategory, HistoryRecord, IHistoryRepository } from '@/history/domain';

import { HISTORY_REPOSITORY, USER_CLIENT } from './constants';
import { gameResult, HistoryFilters, viewerColor } from './history.types';
import { toPgn } from './pgn';
import { parsePgn, PgnImportError, type PgnImportResult } from './pgn-import';
import type { IUserClient } from './user-client.interface';

export interface HistoryPage {
  records: HistoryRecord[];
  total: number;
  page: number;
  pages: number;
  limit: number;
}

@Injectable()
export class HistoryService {
  constructor(
    @Inject(HISTORY_REPOSITORY)
    private readonly repository: IHistoryRepository,
    @Inject(USER_CLIENT)
    private readonly users: IUserClient,
  ) {}

  public async list(userId: string, filters: HistoryFilters): Promise<HistoryPage> {
    const matches = await this.matching(userId, filters);
    const total = matches.length;
    const pages = Math.max(1, Math.ceil(total / filters.limit));
    const page = Math.min(Math.max(1, filters.page), pages);

    return {
      records: matches.slice((page - 1) * filters.limit, page * filters.limit),
      total,
      page,
      pages,
      limit: filters.limit,
    };
  }

  public async detail(userId: string, id: string): Promise<HistoryRecord> {
    return this.accessible(userId, id);
  }

  public async importPgn(userId: string, text: string): Promise<GameImportResultDto> {
    const since = new Date(Date.now() - 60 * 60 * 1000);
    const batches = await this.repository.countImportedBatchesSince(userId, since);
    if (batches >= 5) {
      throw new BadRequestException({
        code: 'IMPORT_RATE_LIMIT',
        message: 'Not more than 5 PGN imports per hour',
      });
    }

    const total = await this.repository.countImported(userId);
    let parsed: PgnImportResult;
    try {
      parsed = parsePgn(text);
    } catch (error) {
      if (error instanceof PgnImportError) {
        throw new BadRequestException({
          code: 'PGN_IMPORT_ERROR',
          message: error.message,
          game: error.game,
        });
      }
      throw error;
    }

    if (total + parsed.games.length > 1000) {
      throw new BadRequestException({
        code: 'IMPORT_LIMIT',
        message: 'Not more than 1000 imported games per user',
      });
    }

    const batchId = randomUUID();
    const records = parsed.games.map((record) => ({
      ...record,
      whitePlayerId: userId,
      blackPlayerId: undefined,
      importedById: userId,
      importBatchId: batchId,
      importedAt: new Date(),
    }));
    if (records.length > 0) await this.repository.saveImported(records);
    return {
      imported: records.length,
      total: total + records.length,
      errors: parsed.errors,
    };
  }

  public async exportPgn(userId: string, id: string): Promise<string> {
    const record = await this.accessible(userId, id);
    if (record.reason === 'aborted') {
      throw new BadRequestException({
        code: 'PGN_ABORTED_NOT_EXPORTABLE',
        message: 'Aborted games cannot be exported to PGN',
      });
    }

    const playerIds = [record.whitePlayerId, record.blackPlayerId].filter(
      (id): id is string => Boolean(id),
    );
    return this.toPgn(record, await this.users.displayNames(playerIds));
  }

  private toPgn(record: HistoryRecord, names?: Record<string, string>): string {
    if (record.isImported) {
      return toPgn(
        record,
        {
          white: record.whiteName ?? record.whitePlayerId,
          black: record.blackName ?? '?',
        },
        record.initialFen,
      );
    }

    return toPgn(
      record,
      {
        white: names?.[record.whitePlayerId] ?? record.whitePlayerId,
        black: record.blackPlayerId
          ? (names?.[record.blackPlayerId] ?? record.blackPlayerId)
          : '?',
      },
      record.initialFen,
    );
  }

  public async exportAllPgn(userId: string, filters: HistoryFilters): Promise<string> {
    const records = (await this.matching(userId, filters)).filter(
      (record) => record.reason !== 'aborted',
    );
    if (records.length === 0) return '';

    const playerIds = new Set<string>();
    for (const record of records) {
      playerIds.add(record.whitePlayerId);
      if (record.blackPlayerId) playerIds.add(record.blackPlayerId);
    }
    const names = await this.users.displayNames([...playerIds]);
    return records.map((record) => this.toPgn(record, names)).join('\n\n');
  }

  private async matching(userId: string, filters: HistoryFilters): Promise<HistoryRecord[]> {
    if (
      filters.opponentId &&
      filters.opponentId !== userId &&
      !(await this.users.isFriend(userId, filters.opponentId))
    ) {
      return [];
    }

    const all = await this.repository.findByPlayer(userId);
    const matches = all.filter(
      (record) => record.status === 'finished' && this.matches(record, userId, filters),
    );
    matches.sort(
      (a, b) => (b.startedAt?.getTime() ?? 0) - (a.startedAt?.getTime() ?? 0),
    );
    return matches;
  }

  private matches(record: HistoryRecord, userId: string, filters: HistoryFilters): boolean {
    const myColor = viewerColor(record.whitePlayerId, record.blackPlayerId, userId);
    if (!myColor) return false;
    if (filters.result && gameResult(record.winner, myColor) !== filters.result) return false;
    if (filters.color && myColor !== filters.color) return false;
    if (
      filters.opponentId &&
      record.whitePlayerId !== filters.opponentId &&
      record.blackPlayerId !== filters.opponentId
    ) {
      return false;
    }
    if (filters.category && classifyCategory(record.timeControl) !== filters.category) {
      return false;
    }

    const started = (record.startedAt ?? record.finishedAt)?.getTime();
    if (filters.from && (!started || started < filters.from.getTime())) return false;
    if (filters.to && (!started || started > filters.to.getTime())) return false;
    return true;
  }

  private async accessible(userId: string, id: string): Promise<HistoryRecord> {
    const record = await this.repository.findById(id);
    if (!record) throw new NotFoundException(`Game not found: ${id}`);

    if (viewerColor(record.whitePlayerId, record.blackPlayerId, userId)) return record;
    // Импорт виден только владельцу, друзьям он не отдаётся по ТЗ.
    if (record.isImported) {
      throw new NotFoundException(`Game not found: ${id}`);
    }
    // Друзья появятся в этапе 4; до этого историю видит только владелец.
    if (await this.users.isFriend(userId, record.whitePlayerId)) return record;
    throw new NotFoundException(`Game not found: ${id}`);
  }
}
