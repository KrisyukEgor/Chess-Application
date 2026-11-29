import type {
  Color,
  GameStatus,
  MoveDto,
  Reason,
  TimeControlDto,
  Winner,
} from '@chess/shared';

export interface HistoryRecord {
  id: string;
  whitePlayerId: string;
  blackPlayerId?: string;
  fen: string;
  status: GameStatus;
  turn: Color;
  moves: MoveDto[];
  winner: Winner;
  reason?: Reason;
  timeControl?: TimeControlDto;
  whiteTimeMs?: number;
  blackTimeMs?: number;
  startedAt?: Date;
  finishedAt?: Date;
  isImported?: boolean;
  importedById?: string;
  importBatchId?: string;
  importedAt?: Date;
  whiteName?: string;
  blackName?: string;
  initialFen?: string;
}
