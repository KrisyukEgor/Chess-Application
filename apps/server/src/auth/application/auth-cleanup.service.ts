import { Inject, Injectable, Logger, OnModuleDestroy, OnModuleInit } from '@nestjs/common';

import { USER_REPOSITORY } from '@/auth/application/auth.constants';
import { IUserRepository } from '@/auth/domain';

const CLEANUP_INTERVAL_MS = 60 * 60 * 1000;
const UNVERIFIED_TTL_MS = 7 * 24 * 60 * 60 * 1000;

@Injectable()
export class AuthCleanupService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(AuthCleanupService.name);
  private timer?: NodeJS.Timeout;

  constructor(
    @Inject(USER_REPOSITORY)
    private readonly userRepository: IUserRepository,
  ) {}

  public onModuleInit(): void {
    this.timer = setInterval(() => void this.cleanup(), CLEANUP_INTERVAL_MS);
    this.timer.unref();
    void this.cleanup();
  }

  public onModuleDestroy(): void {
    clearInterval(this.timer);
  }

  private async cleanup(): Promise<void> {
    try {
      const before = new Date(Date.now() - UNVERIFIED_TTL_MS);
      const removed = await this.userRepository.deleteExpiredUnverified(before);
      if (removed > 0) {
        this.logger.log(`Удалено неподтверждённых учётных записей: ${removed}`);
      }
    } catch (error) {
      this.logger.error(error instanceof Error ? error.stack : String(error));
    }
  }
}
