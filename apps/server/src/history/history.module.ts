import { Module } from '@nestjs/common';

import {
  HISTORY_REPOSITORY,
  HistoryService,
  USER_CLIENT,
} from '@/history/application';
import { MonolithUserClient, PrismaHistoryRepository } from '@/history/infrastructure';
import { HistoryController } from '@/history/presentation';

@Module({
  controllers: [HistoryController],
  providers: [
    HistoryService,
    { provide: HISTORY_REPOSITORY, useClass: PrismaHistoryRepository },
    { provide: USER_CLIENT, useClass: MonolithUserClient },
  ],
  exports: [HistoryService],
})
export class HistoryModule {}
