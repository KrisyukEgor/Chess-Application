import { Body, Controller, Post } from '@nestjs/common';

import { GameService } from '@/game/application';
import { CreateGameDto } from '@/game/presentation/dto';
import { GamePresenter } from '@/game/presentation/game.presenter';

@Controller('games')
export class GameController {
  constructor(private readonly gameService: GameService) {}

  @Post()
  public async createGame(@Body() body: CreateGameDto) {
    const game = await this.gameService.createGame(body.userId);
    return GamePresenter.toDto(game);
  }
}


