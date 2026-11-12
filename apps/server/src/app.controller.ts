import { GameStateDto } from '@chess/shared';
import { Controller, Get } from '@nestjs/common';

import { AppService } from '@/app.service';

@Controller('api')
export class AppController {
  constructor(private readonly appService: AppService) {}

  @Get('health')
  getHealth(): { status: string; timestamp: string } {
    return this.appService.getHealth();
  }

  @Get('chess/initial-state')
  getInitialState(): GameStateDto {
    return this.appService.getInitialState();
  }
}


