import { ConfigService } from '@nestjs/config';

import { IMailer } from '@/auth/application';
import { ConsoleMailer } from '@/auth/infrastructure/mailer/console.mailer';
import { SmtpMailer } from '@/auth/infrastructure/mailer/smtp.mailer';
import { AppConfig } from '@/shared/config';

export function createMailer(configService: ConfigService): IMailer {
  const mail = configService.get<AppConfig>('app')!.mail;

  return mail.smtp.host ? new SmtpMailer(mail) : new ConsoleMailer();
}
