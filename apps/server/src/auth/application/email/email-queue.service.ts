import {
  Inject,
  Injectable,
  Logger,
  OnModuleDestroy,
  OnModuleInit,
  Optional,
} from '@nestjs/common';

import {
  EMAIL_BATCH_SIZE,
  EMAIL_MAX_ATTEMPTS,
  EMAIL_OUTBOX_REPOSITORY,
  EMAIL_POLL_INTERVAL_MS,
  EMAIL_RATE_PER_HOUR,
  EMAIL_RATE_PER_MINUTE,
  EMAIL_RATE_POSTPONE_MS,
  EMAIL_RATE_WINDOW_HOUR_MS,
  EMAIL_RATE_WINDOW_MINUTE_MS,
  EMAIL_RETRY_BASE_MS,
  MAILER,
} from '@/auth/application/auth.constants';
import { EmailMessage, IEmailOutboxRepository, IMailer } from '@/auth/application/email/email.ports';
import {
  ISettingsProvider,
  SETTINGS_PROVIDER,
} from '@/shared/application';

@Injectable()
export class EmailQueueService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(EmailQueueService.name);
  private timer?: NodeJS.Timeout;
  private isProcessing = false;

  constructor(
    @Inject(EMAIL_OUTBOX_REPOSITORY)
    private readonly outbox: IEmailOutboxRepository,
    @Inject(MAILER)
    private readonly mailer: IMailer,
    @Optional() @Inject(SETTINGS_PROVIDER) private readonly settings?: ISettingsProvider,
  ) {}

  public onModuleInit(): void {
    this.timer = setInterval(() => void this.processDue(), EMAIL_POLL_INTERVAL_MS);
    this.timer.unref();
  }

  public onModuleDestroy(): void {
    clearInterval(this.timer);
  }

  public async enqueue(message: EmailMessage): Promise<void> {
    await this.outbox.enqueue(message);
  }

  public async processDue(): Promise<void> {
    if (this.isProcessing) {
      return;
    }
    this.isProcessing = true;

    try {
      const now = new Date();
      const due = await this.outbox.findDue(now, EMAIL_BATCH_SIZE);

      for (const message of due) {
        if (await this.isRateLimited(message.to, now)) {
          await this.outbox.postpone(message.id, new Date(now.getTime() + EMAIL_RATE_POSTPONE_MS));
          continue;
        }

        try {
          await this.mailer.send(message);
          await this.outbox.markSent(message.id, new Date());
        } catch (error) {
          const reason = error instanceof Error ? error.message : String(error);
          const isPermanent = message.attempts + 1 >= EMAIL_MAX_ATTEMPTS;
          const nextAttemptAt = isPermanent
            ? undefined
            : new Date(now.getTime() + 2 ** message.attempts * EMAIL_RETRY_BASE_MS);

          await this.outbox.markFailed(message.id, reason, nextAttemptAt);
          this.logger.warn(`Письмо ${message.id} не отправлено: ${reason}`);
        }
      }
    } catch (error) {
      this.logger.error(error instanceof Error ? error.stack : String(error));
    } finally {
      this.isProcessing = false;
    }
  }

  private async isRateLimited(to: string, now: Date): Promise<boolean> {
    const lastMinute = await this.outbox.countSentSince(
      to,
      new Date(now.getTime() - EMAIL_RATE_WINDOW_MINUTE_MS),
    );
    if (lastMinute >= EMAIL_RATE_PER_MINUTE) {
      return true;
    }

    const lastHour = await this.outbox.countSentSince(
      to,
      new Date(now.getTime() - EMAIL_RATE_WINDOW_HOUR_MS),
    );
    if (lastHour >= EMAIL_RATE_PER_HOUR) return true;

    if (this.settings) {
      const dailyLimit = await this.settings.get('mailDailyLimit');
      const lastDay = await this.outbox.countSentSince(
        to,
        new Date(now.getTime() - 24 * EMAIL_RATE_WINDOW_HOUR_MS),
      );
      return lastDay >= dailyLimit;
    }
    return false;
  }
}
