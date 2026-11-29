import { Game } from '@/game/domain';

export interface GameSnapshot {
  game: Game;
  isCheck: boolean;
  isCheckmate: boolean;
  isDraw: boolean;
  whiteTimeMs?: number;
  blackTimeMs?: number;
  serverTime: Date;
}

export interface MoveTiming {
  rttMs?: number;
  messageId?: string;
  halfmove?: number;
  fenBefore?: string;
  now?: Date;
}
