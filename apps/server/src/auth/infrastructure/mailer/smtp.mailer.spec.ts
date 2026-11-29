import { createTransport } from 'nodemailer';

import { SmtpMailer } from '@/auth/infrastructure/mailer/smtp.mailer';
import { AppConfig } from '@/shared/config';

jest.mock('nodemailer');

type MailConfig = AppConfig['mail'];

function mailConfig(overrides: Partial<MailConfig['smtp']> = {}): MailConfig {
  return {
    from: 'Chess Platform <no-reply@example.com>',
    smtp: {
      host: 'smtp.example.com',
      port: 465,
      secure: true,
      user: 'mailer',
      password: 'secret',
      ...overrides,
    },
  };
}

describe('SmtpMailer', () => {
  const sendMail = jest.fn();
  const createTransportMock = createTransport as unknown as jest.Mock;

  beforeEach(() => {
    sendMail.mockReset();
    createTransportMock.mockReset();
    createTransportMock.mockReturnValue({ sendMail });
  });

  it('передаёт письмо в SMTP с настроенным транспортом', async () => {
    await new SmtpMailer(mailConfig()).send({
      to: 'player@example.com',
      subject: 'Подтверждение почты',
      body: 'Ссылка внутри',
    });

    expect(createTransportMock).toHaveBeenCalledWith({
      host: 'smtp.example.com',
      port: 465,
      secure: true,
      auth: { user: 'mailer', pass: 'secret' },
    });
    expect(sendMail).toHaveBeenCalledWith({
      from: 'Chess Platform <no-reply@example.com>',
      to: 'player@example.com',
      subject: 'Подтверждение почты',
      text: 'Ссылка внутри',
    });
  });

  it('не передаёт auth, если логин не задан', async () => {
    await new SmtpMailer(mailConfig({ user: undefined, password: undefined })).send({
      to: 'player@example.com',
      subject: 'Тема',
      body: 'Текст',
    });

    expect(createTransportMock.mock.calls[0][0].auth).toBeUndefined();
  });

  it('пробрасывает ошибку SMTP вызывающему', async () => {
    sendMail.mockRejectedValue(new Error('550 mailbox unavailable'));

    await expect(
      new SmtpMailer(mailConfig()).send({
        to: 'player@example.com',
        subject: 'Тема',
        body: 'Текст',
      }),
    ).rejects.toThrow('550 mailbox unavailable');
  });
});
