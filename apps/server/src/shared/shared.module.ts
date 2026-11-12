import { Global, Module } from '@nestjs/common';

import { EVENT_BUS } from '@/shared/application';
import { InMemoryEventBus, PrismaService } from '@/shared/infrastructure';

@Global()
@Module({
  providers: [
    PrismaService,
    {
      provide: EVENT_BUS,
      useClass: InMemoryEventBus,
    },
  ],
  exports: [PrismaService, EVENT_BUS],
})
export class SharedModule {}

