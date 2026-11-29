import { Logger } from '@nestjs/common';

import {
  EmailMessage,
  EmailOutboxRecord,
  IEmailOutboxRepository,
  IMailer,
} from '@/auth/application/email/email.ports';
import { EmailQueueService } from '@/auth/application/email/email-queue.service';

const MAX_ATTEMPTS = 5;
const MINUTE = 60_000;
const HOUR = 3_600_000;

interface StoredEmail extends EmailOutboxRecord {
  sentAt?: Date;
  error?: string;
}

class InMemoryEmailOutbox implements IEmailOutboxRepository {
  public readonly records: StoredEmail[] = [];

  public async enqueue(message: EmailMessage): Promise<void> {
    this.records.push({
      id: `mail-${this.records.length + 1}`,
      ...message,
      attempts: 0,
      nextAttemptAt: new Date(),
    });
  }

  public async findDue(at: Date, limit: number): Promise<EmailOutboxRecord[]> {
    return this.records
      .filter(
        (record) => !record.sentAt && record.attempts < MAX_ATTEMPTS && record.nextAttemptAt <= at,
      )
      .slice(0, limit)
      .map((record) => ({ ...record }));
  }

  public async countSentSince(to: string, since: Date): Promise<number> {
    return this.records.filter(
      (record) => record.to === to && record.sentAt && record.sentAt >= since,
    ).length;
  }

  public async markSent(id: string, at: Date): Promise<void> {
    const record = this.get(id);
    record.sentAt = at;
    record.error = undefined;
  }

  public async markFailed(id: string, error: string, nextAttemptAt?: Date): Promise<void> {
    const record = this.get(id);
    record.error = error;
    record.attempts += 1;
    record.nextAttemptAt = nextAttemptAt ?? new Date();
  }

  public async postpone(id: string, nextAttemptAt: Date): Promise<void> {
    this.get(id).nextAttemptAt = nextAttemptAt;
  }

  public get(id: string): StoredEmail {
    const record = this.records.find((item) => item.id === id);
    if (!record) {
      throw new Error(`Письма ${id} нет в очереди`);
    }
    return record;
  }
}

class RecordingMailer implements IMailer {
  public readonly sent: { to: string; subject: string; body: string }[] = [];
  public failsFor?: (message: { to: string }) => boolean;

  public async send(message: { to: string; subject: string; body: string }): Promise<void> {
    if (this.failsFor?.(message)) {
      throw new Error('SMTP недоступен');
    }
    this.sent.push({ to: message.to, subject: message.subject, body: message.body });
  }
}

function message(to = 'player@example.com', kind = 'verify'): EmailMessage {
  return { to, kind, subject: 'Тема', body: 'Текст письма' };
}

describe('EmailQueueService', () => {
  let outbox: InMemoryEmailOutbox;
  let mailer: RecordingMailer;
  let service: EmailQueueService;

  beforeEach(() => {
    outbox = new InMemoryEmailOutbox();
    mailer = new RecordingMailer();
    service = new EmailQueueService(outbox, mailer);
    jest.spyOn(Logger.prototype, 'warn').mockImplementation(() => undefined);
    jest.spyOn(Logger.prototype, 'error').mockImplementation(() => undefined);
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  it('отправляет письмо и помечает его отправленным', async () => {
    await service.enqueue(message());

    await service.processDue();

    expect(mailer.sent).toEqual([
      { to: 'player@example.com', subject: 'Тема', body: 'Текст письма' },
    ]);
    expect(outbox.records[0].sentAt).toBeInstanceOf(Date);
    expect(outbox.records[0].attempts).toBe(0);
  });

  it('после ошибки оставляет письмо в очереди с повтором в будущем', async () => {
    mailer.failsFor = () => true;
    await service.enqueue(message());

    await service.processDue();

    const [record] = outbox.records;
    expect(mailer.sent).toHaveLength(0);
    expect(record.sentAt).toBeUndefined();
    expect(record.attempts).toBe(1);
    expect(record.error).toBe('SMTP недоступен');
    expect(record.nextAttemptAt.getTime()).toBeGreaterThan(Date.now());
    expect(await outbox.findDue(new Date(), 10)).toHaveLength(0);
  });

  it('выбрасывает письмо из очереди после пятой неудачной попытки', async () => {
    mailer.failsFor = () => true;
    await service.enqueue(message());
    outbox.records[0].attempts = MAX_ATTEMPTS - 1;

    await service.processDue();

    expect(outbox.records[0].attempts).toBe(MAX_ATTEMPTS);
    expect(await outbox.findDue(new Date(Date.now() + HOUR), 10)).toHaveLength(0);
    expect(mailer.sent).toHaveLength(0);
  });

  it('откладывает второе письмо тому же адресу в пределах минуты', async () => {
    await service.enqueue(message());
    await service.enqueue(message(undefined, 'reset'));
    const before = Date.now();

    await service.processDue();

    expect(mailer.sent).toHaveLength(1);
    const postponed = outbox.records[1];
    expect(postponed.sentAt).toBeUndefined();
    expect(postponed.attempts).toBe(0);
    expect(postponed.nextAttemptAt.getTime()).toBeGreaterThanOrEqual(before + MINUTE);
  });

  it('не отправляет больше трёх писем в час на один адрес', async () => {
    const tenMinutesAgo = new Date(Date.now() - 10 * MINUTE);
    for (let index = 0; index < 3; index += 1) {
      await service.enqueue(message());
      outbox.records[index].sentAt = tenMinutesAgo;
    }
    await service.enqueue(message());

    await service.processDue();

    expect(mailer.sent).toHaveLength(0);
    expect(outbox.records[3].sentAt).toBeUndefined();
  });

  it('сбой одного письма не мешает отправке следующего', async () => {
    mailer.failsFor = (item) => item.to === 'broken@example.com';
    await service.enqueue(message('broken@example.com'));
    await service.enqueue(message('ok@example.com'));

    await service.processDue();

    expect(mailer.sent).toEqual([{ to: 'ok@example.com', subject: 'Тема', body: 'Текст письма' }]);
    expect(outbox.records[0].sentAt).toBeUndefined();
    expect(outbox.records[0].attempts).toBe(1);
    expect(outbox.records[1].sentAt).toBeInstanceOf(Date);
  });
});
