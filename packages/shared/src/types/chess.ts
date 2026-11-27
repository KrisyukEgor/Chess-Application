export type Color = 'w' | 'b';
export type PieceType = 'p' | 'n' | 'b' | 'r' | 'q' | 'k';
export type Winner = Color | 'draw' | null;
export type DrawReason = 'stalemate' | 'repetition' | 'fifty_moves' | 'insufficient_material';
export type Reason =
  | 'checkmate'
  | 'resignation'
  | 'timeout'
  | 'draw_agreement'
  | 'aborted'
  | 'abandonment'
  | 'administrative'
  | 'inactivity'
  | DrawReason;
export type GameStatus = 'waiting' | 'in_progress' | 'finished';
export type RoomStatus = 'waiting' | 'in_game' | 'closed';


export interface Piece {
  type: PieceType;
  color: Color;
}

export type Square =
  | 'a8' | 'b8' | 'c8' | 'd8' | 'e8' | 'f8' | 'g8' | 'h8'
  | 'a7' | 'b7' | 'c7' | 'd7' | 'e7' | 'f7' | 'g7' | 'h7'
  | 'a6' | 'b6' | 'c6' | 'd6' | 'e6' | 'f6' | 'g6' | 'h6'
  | 'a5' | 'b5' | 'c5' | 'd5' | 'e5' | 'f5' | 'g5' | 'h5'
  | 'a4' | 'b4' | 'c4' | 'd4' | 'e4' | 'f4' | 'g4' | 'h4'
  | 'a3' | 'b3' | 'c3' | 'd3' | 'e3' | 'f3' | 'g3' | 'h3'
  | 'a2' | 'b2' | 'c2' | 'd2' | 'e2' | 'f2' | 'g2' | 'h2'
  | 'a1' | 'b1' | 'c1' | 'd1' | 'e1' | 'f1' | 'g1' | 'h1';

export interface ChessMoveDto {
  from: Square;
  to: Square;
  promotion?: Exclude<PieceType, 'p' | 'k'>;
}

export interface MoveDto {
  halfmove: number;
  from: Square;
  to: Square;
  promotion?: Exclude<PieceType, 'p' | 'k'>;
  san: string;
  uci: string;
  fenAfter: string;
  whiteTimeMs?: number;
  blackTimeMs?: number;
}

export interface GameStateDto {
  id: string;
  fen: string;
  turn: Color;
  status: GameStatus;
  isCheck: boolean;
  isCheckmate: boolean;
  isDraw: boolean;
  winner: Winner;
  reason?: Reason;
  moves: MoveDto[];
  whiteTimeMs?: number;
  blackTimeMs?: number;
  serverTime: string;
  drawOffer?: { by: Color };
  takebackRequest?: { by: Color; plies: number };
}

export interface GameErrorDto {
  code: string;
  message: string;
}

export interface TimeControlDto {
  minutes: number;
  incrementSeconds: number;
}

export type RoomRole = 'white' | 'black' | 'observer';

export interface RoomDto {
  id: string;
  code: string;
  creatorId: string;
  creatorColor: Color;
  whitePlayerId?: string;
  blackPlayerId?: string;
  observers: string[];
  timeControl?: TimeControlDto;
  rated: boolean;
  allowObservers: boolean;
  gameId?: string;
  status: RoomStatus;
  createdAt: Date;
  expiresAt: Date;
}

export interface CreateRoomDto {
  creatorColor: Color;
  timeControl?: TimeControlDto;
  rated: boolean;
  allowObservers: boolean;
}

export interface JoinRoomDto {
  role: RoomRole;
}

