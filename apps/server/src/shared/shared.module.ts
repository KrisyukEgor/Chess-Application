import { Global, Module } from '@nestjs/common';

import { EVENT_BUS, REDIS_SERVICE } from '@/shared/application';
import { InMemoryEventBus, PrismaService, RedisService } from '@/shared/infrastructure';

@Global()
@Module({
  providers: [
    PrismaService,
    {
      provide: REDIS_SERVICE,
      useClass: RedisService,
    },
    {
      provide: EVENT_BUS,
      useClass: InMemoryEventBus,
    },
  ],
  exports: [PrismaService, REDIS_SERVICE, EVENT_BUS],
})
export class SharedModule {}

