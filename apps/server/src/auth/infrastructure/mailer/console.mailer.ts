import { Injectable, Logger } from '@nestjs/common';

import { IMailer } from '@/auth/application';

// shortcut: SMTP не подключён, письма печатаются в лог сервера; при появлении
// провайдера заменить на SMTP-реализацию того же IMailer.
@Injectable()
export class ConsoleMailer implements IMailer {
  private readonly logger = new Logger('Mailer');

  public async send(message: { to: string; subject: string; body: string }): Promise<void> {
    this.logger.log(`Кому: ${message.to}\nТема: ${message.subject}\n${message.body}`);
  }
}
