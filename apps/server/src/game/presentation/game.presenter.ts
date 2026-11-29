import { GameStateDto, MoveDto } from '@chess/shared';

import { GameSnapshot } from '@/game/application';
import { Move } from '@/game/domain';

export class GamePresenter {
  public static toDto(snapshot: GameSnapshot): GameStateDto {
    const { game } = snapshot;

    return {
      id: game.id,
      lastPly: game.moves.length,
      fen: game.fen.value,
      turn: game.turn,
      status: game.status,
      isCheck: snapshot.isCheck,
      isCheckmate: snapshot.isCheckmate,
      isDraw: snapshot.isDraw,
      winner: game.winner ?? null,
      reason: game.reason,
      moves: game.moves.map((move) => GamePresenter.toMoveDto(move)),
      whiteTimeMs: snapshot.whiteTimeMs,
      blackTimeMs: snapshot.blackTimeMs,
      serverTime: snapshot.serverTime.toISOString(),
      drawOffer: game.drawOffer ? { by: game.drawOffer.by } : undefined,
      takebackRequest: game.takebackRequest
        ? { by: game.takebackRequest.by, plies: game.takebackRequest.plies }
        : undefined,
    };
  }

  private static toMoveDto(move: Move): MoveDto {
    return {
      halfmove: move.halfmove,
      from: move.from,
      to: move.to,
      promotion: move.promotion,
      san: move.san,
      uci: move.uci,
      fenAfter: move.fenAfter,
      whiteTimeMs: move.whiteTimeMs,
      blackTimeMs: move.blackTimeMs,
    };
  }
}
