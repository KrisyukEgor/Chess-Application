import { Module } from '@nestjs/common';

import {
  FRIEND_REPOSITORY,
  FriendService,
  HISTORY_CLIENT,
  ROOM_CLIENT,
  USER_DIRECTORY,
} from '@/friends/application';
import {
  MonolithHistoryClient,
  MonolithRoomClient,
  MonolithUserDirectory,
  PrismaFriendRepository,
} from '@/friends/infrastructure';
import { FriendController } from '@/friends/presentation';
import { HistoryModule } from '@/history';
import { RoomModule } from '@/room';

@Module({
  imports: [HistoryModule, RoomModule],
  controllers: [FriendController],
  providers: [
    FriendService,
    { provide: FRIEND_REPOSITORY, useClass: PrismaFriendRepository },
    { provide: USER_DIRECTORY, useClass: MonolithUserDirectory },
    { provide: HISTORY_CLIENT, useClass: MonolithHistoryClient },
    { provide: ROOM_CLIENT, useClass: MonolithRoomClient },
  ],
  exports: [FriendService],
})
export class FriendsModule {}
