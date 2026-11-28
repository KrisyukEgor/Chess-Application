import type { Color, GameStateDto, Reason, TimeControlDto, Winner } from './chess';

export type GameCategory = 'bullet' | 'blitz' | 'rapid';
export type GameResult = 'win' | 'loss' | 'draw';

export interface GameHistoryItemDto {
  id: string;
  whitePlayerId: string;
  blackPlayerId?: string;
  winner: Winner;
  reason?: Reason;
  rated: boolean;
  timeControl?: TimeControlDto;
  category?: GameCategory;
  result: GameResult;
  myColor: Color;
  whiteName?: string;
  blackName?: string;
  isImported: boolean;
  initialFen?: string;
  plies: number;
  startedAt?: string;
  finishedAt?: string;
}

export interface GameHistoryDetailDto extends GameHistoryItemDto {
  state: GameStateDto;
}

export interface PgnImportIssueDto {
  game: number;
  move?: number;
  message: string;
}

export interface GameImportResultDto {
  imported: number;
  total: number;
  errors: PgnImportIssueDto[];
}

export interface GameHistoryPageDto {
  items: GameHistoryItemDto[];
  total: number;
  page: number;
  pages: number;
  limit: number;
}
