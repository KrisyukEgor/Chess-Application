import { Game } from './aggregate-roots/game.aggregate';
import { GameId } from './value-objects';

export interface IGameRepository {
  findById(id: GameId): Promise<Game | null>;
  save(game: Game): Promise<void>;
}

