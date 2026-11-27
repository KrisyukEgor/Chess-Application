import { createTransport, Transporter } from 'nodemailer';

import { IMailer } from '@/auth/application';
import { AppConfig } from '@/shared/config';

export class SmtpMailer implements IMailer {
  private readonly from: string;
  private readonly transporter: Transporter;

  constructor(mail: AppConfig['mail']) {
    this.from = mail.from;
    this.transporter = createTransport({
      host: mail.smtp.host,
      port: mail.smtp.port,
      secure: mail.smtp.secure,
      auth: mail.smtp.user ? { user: mail.smtp.user, pass: mail.smtp.password } : undefined,
    });
  }

  public async send(message: { to: string; subject: string; body: string }): Promise<void> {
    await this.transporter.sendMail({
      from: this.from,
      to: message.to,
      subject: message.subject,
      text: message.body,
    });
  }
}
