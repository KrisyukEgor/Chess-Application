import { Game, GameId, IGameRepository } from '@/game/domain';

export class InMemoryGameRepository implements IGameRepository {
  private readonly games = new Map<string, Game>();

  public async findById(id: GameId): Promise<Game | null> {
    const game = this.games.get(id.value);
    return game ?? null;
  }

  public async save(game: Game): Promise<void> {
    this.games.set(game.id, game);
  }
}
