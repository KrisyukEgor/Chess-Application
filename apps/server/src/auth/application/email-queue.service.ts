import { Inject, Injectable, Logger, OnModuleDestroy, OnModuleInit } from '@nestjs/common';

import { EMAIL_OUTBOX_REPOSITORY, MAILER } from '@/auth/application/auth.constants';
import { EmailMessage, IEmailOutboxRepository, IMailer } from '@/auth/application/email.ports';

const POLL_INTERVAL_MS = 2_000;
const MAX_ATTEMPTS = 5;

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
  ) {}

  public onModuleInit(): void {
    this.timer = setInterval(() => void this.processDue(), POLL_INTERVAL_MS);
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
      const due = await this.outbox.findDue(now, 10);

      for (const message of due) {
        if (await this.isRateLimited(message.to, now)) {
          await this.outbox.postpone(message.id, new Date(now.getTime() + 60_000));
          continue;
        }

        try {
          await this.mailer.send(message);
          await this.outbox.markSent(message.id, new Date());
        } catch (error) {
          const reason = error instanceof Error ? error.message : String(error);
          const isPermanent = message.attempts + 1 >= MAX_ATTEMPTS;
          const nextAttemptAt = isPermanent
            ? undefined
            : new Date(now.getTime() + 2 ** message.attempts * 5_000);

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
    const lastMinute = await this.outbox.countSentSince(to, new Date(now.getTime() - 60_000));
    if (lastMinute > 0) {
      return true;
    }

    const lastHour = await this.outbox.countSentSince(to, new Date(now.getTime() - 3_600_000));
    return lastHour >= 3;
  }
}
