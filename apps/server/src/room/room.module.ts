import { Module } from '@nestjs/common';

import { GameModule } from '@/game/game.module';
import { GAME_CLIENT, ROOM_REPOSITORY, RoomService } from '@/room/application';
import { MonolithGameClient, PrismaRoomRepository } from '@/room/infrastructure';
import { RoomController } from '@/room/presentation';

@Module({
  imports: [GameModule],
  controllers: [RoomController],
  providers: [
    RoomService,
    {
      provide: ROOM_REPOSITORY,
      useClass: PrismaRoomRepository,
    },
    {
      provide: GAME_CLIENT,
      useClass: MonolithGameClient,
    },
  ],
  exports: [RoomService],
})
export class RoomModule {}
