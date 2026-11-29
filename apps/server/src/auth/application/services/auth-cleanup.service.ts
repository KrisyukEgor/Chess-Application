import { Inject, Injectable, Logger } from '@nestjs/common';
import { Cron, CronExpression } from '@nestjs/schedule';

import { UNVERIFIED_USER_TTL_MS, USER_REPOSITORY } from '@/auth/application/auth.constants';
import { IUserRepository } from '@/auth/domain';

@Injectable()
export class AuthCleanupService {
  private readonly logger = new Logger(AuthCleanupService.name);

  constructor(
    @Inject(USER_REPOSITORY)
    private readonly userRepository: IUserRepository,
  ) {}

  @Cron(CronExpression.EVERY_HOUR)
  public async cleanupExpiredUsers(): Promise<void> {
    try {
      const before = new Date(Date.now() - UNVERIFIED_USER_TTL_MS);
      const removed = await this.userRepository.deleteExpiredUnverified(before);
      if (removed > 0) {
        this.logger.log(`Удалено неподтверждённых учётных записей: ${removed}`);
      }
    } catch (error) {
      this.logger.error(error instanceof Error ? error.stack : String(error));
    }
  }
}
