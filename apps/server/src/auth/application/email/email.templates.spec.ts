import {
  emailTakenEmail,
  passwordChangedEmail,
  passwordResetEmail,
  verificationEmail,
} from '@/auth/application/email/email.templates';

const CLIENT_URL = 'http://localhost:5173';

describe('Письма', () => {
  it('подтверждение ведёт на клиент, содержит токен и срок 24 часа', () => {
    const { subject, body } = verificationEmail(CLIENT_URL, 'verify-token');

    expect(subject).toBe('Подтверждение почты');
    expect(body).toContain(`${CLIENT_URL}/confirm-email?token=verify-token`);
    expect(body).toContain('24 часа');
  });

  it('сброс пароля содержит токен и срок 30 минут', () => {
    const { subject, body } = passwordResetEmail(CLIENT_URL, 'reset-token');

    expect(subject).toBe('Сброс пароля');
    expect(body).toContain(`${CLIENT_URL}/reset-password?token=reset-token`);
    expect(body).toContain('30 минут');
  });

  it('письмо о смене пароля сообщает о завершении сессий', () => {
    const { body } = passwordChangedEmail();

    expect(body).toContain('изменён');
    expect(body).toContain('сессии завершены');
  });

  it('письмо о занятом адресе не содержит ссылок и пароля', () => {
    const { body } = emailTakenEmail();

    expect(body).toContain('уже зарегистрирована');
    expect(body).not.toContain('http');
  });
});
