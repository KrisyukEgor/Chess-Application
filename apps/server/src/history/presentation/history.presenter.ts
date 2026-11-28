import type {
  GameHistoryDetailDto,
  GameHistoryItemDto,
  GameStateDto,
} from '@chess/shared';
import { Chess } from 'chess.js';

import { gameResult, viewerColor } from '@/history/application';
import { classifyCategory, HistoryRecord } from '@/history/domain';

export class HistoryPresenter {
  public static toItem(record: HistoryRecord, viewerId: string): GameHistoryItemDto {
    const myColor = viewerColor(record.whitePlayerId, record.blackPlayerId, viewerId) ?? 'w';
    return {
      id: record.id,
      whitePlayerId: record.whitePlayerId,
      blackPlayerId: record.blackPlayerId,
      winner: record.winner,
      reason: record.reason,
      rated: record.rated,
      timeControl: record.timeControl,
      category: classifyCategory(record.timeControl),
      result: gameResult(record.winner, myColor),
      myColor,
      whiteName: record.whiteName,
      blackName: record.blackName,
      isImported: record.isImported ?? false,
      initialFen: record.initialFen,
      plies: record.moves.length,
      startedAt: record.startedAt?.toISOString(),
      finishedAt: record.finishedAt?.toISOString(),
    };
  }

  public static toDetail(record: HistoryRecord, viewerId: string): GameHistoryDetailDto {
    return {
      ...this.toItem(record, viewerId),
      state: this.toState(record),
    };
  }

  private static toState(record: HistoryRecord): GameStateDto {
    const chess = new Chess(record.fen);
    return {
      id: record.id,
      fen: record.fen,
      turn: record.turn,
      status: record.status,
      isCheck: chess.isCheck(),
      isCheckmate: chess.isCheckmate(),
      isDraw: chess.isDraw(),
      winner: record.winner,
      reason: record.reason,
      moves: record.moves,
      whiteTimeMs: record.whiteTimeMs,
      blackTimeMs: record.blackTimeMs,
      serverTime: (record.finishedAt ?? new Date()).toISOString(),
    };
  }
}
