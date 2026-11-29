import { Global, Module } from '@nestjs/common';

import {
  NOTIFICATION_REPOSITORY,
  NotificationEventSubscriber,
  NotificationService,
} from '@/notifications/application';
import { PrismaNotificationRepository } from '@/notifications/infrastructure';
import { NotificationController } from '@/notifications/presentation';

@Global()
@Module({
  controllers: [NotificationController],
  providers: [
    NotificationService,
    NotificationEventSubscriber,
    { provide: NOTIFICATION_REPOSITORY, useClass: PrismaNotificationRepository },
  ],
  exports: [NotificationService],
})
export class NotificationsModule {}
