import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { ScheduleModule } from '@nestjs/schedule';

import { AdminModule } from '@/admin';
import { AppController } from '@/app.controller';
import { AppService } from '@/app.service';
import { AuthModule } from '@/auth';
import { FriendsModule } from '@/friends';
import { GameModule } from '@/game';
import { HistoryModule } from '@/history';
import { NotificationsModule } from '@/notifications';
import { ProfileModule } from '@/profile';
import { RoomModule } from '@/room';
import { appConfig } from '@/shared/config';
import { SharedModule } from '@/shared/shared.module';

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      load: [appConfig],
    }),
    ScheduleModule.forRoot(),
    SharedModule,
    AuthModule,
    GameModule,
    RoomModule,
    HistoryModule,
    FriendsModule,
    ProfileModule,
    AdminModule,
    NotificationsModule,
  ],
  controllers: [AppController],
  providers: [AppService],
})
export class AppModule {}
