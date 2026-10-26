import { GameStateDto } from '@chess/shared';

import { Game } from '@/game/domain';

export class GamePresenter {
  public static toDto(game: Game): GameStateDto {
    return {
      id: game.id,
      fen: game.fen.value,
      turn: game.turn,
      isCheck: false,
      isCheckmate: game.status === 'finished' && game.winner !== 'draw' && game.winner !== null,
      isDraw: game.status === 'finished' && game.winner === 'draw',
      winner: game.winner,
    };
  }
}
