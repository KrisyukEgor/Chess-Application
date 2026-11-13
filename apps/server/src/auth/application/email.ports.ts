export type EmailTokenKind = 'verify' | 'reset';

export interface EmailTokenRecord {
  id: string;
  userId: string;
  kind: EmailTokenKind;
  tokenHash: string;
  expiresAt: Date;
  consumedAt?: Date;
}

export interface EmailMessage {
  to: string;
  kind: string;
  subject: string;
  body: string;
}

export interface EmailOutboxRecord {
  id: string;
  to: string;
  kind: string;
  subject: string;
  body: string;
  attempts: number;
  nextAttemptAt: Date;
}

export interface IEmailTokenRepository {
  create(record: Omit<EmailTokenRecord, 'consumedAt'>): Promise<void>;
  findValid(tokenHash: string, kind: EmailTokenKind): Promise<EmailTokenRecord | null>;
  consume(id: string, at: Date): Promise<void>;
  invalidate(userId: string, kind: EmailTokenKind, at: Date): Promise<void>;
}

export interface IEmailOutboxRepository {
  enqueue(message: EmailMessage): Promise<void>;
  findDue(at: Date, limit: number): Promise<EmailOutboxRecord[]>;
  countSentSince(to: string, since: Date): Promise<number>;
  markSent(id: string, at: Date): Promise<void>;
  markFailed(id: string, error: string, nextAttemptAt?: Date): Promise<void>;
  postpone(id: string, nextAttemptAt: Date): Promise<void>;
}

export interface IMailer {
  send(message: Pick<EmailMessage, 'to' | 'subject' | 'body'>): Promise<void>;
}
