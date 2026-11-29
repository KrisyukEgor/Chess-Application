import { Global, Module } from '@nestjs/common';

import { EVENT_BUS, SETTINGS_PROVIDER } from '@/shared/application';
import { InMemoryEventBus, PrismaService, SettingsProvider } from '@/shared/infrastructure';

@Global()
@Module({
  providers: [
    PrismaService,
    {
      provide: EVENT_BUS,
      useClass: InMemoryEventBus,
    },
    {
      provide: SETTINGS_PROVIDER,
      useClass: SettingsProvider,
    },
  ],
  exports: [PrismaService, EVENT_BUS, SETTINGS_PROVIDER],
})
export class SharedModule {}
