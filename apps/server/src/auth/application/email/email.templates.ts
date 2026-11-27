export interface EmailContent {
  subject: string;
  body: string;
}

export function verificationEmail(clientUrl: string, token: string): EmailContent {
  return {
    subject: 'Подтверждение почты',
    body: [
      'Здравствуйте!',
      '',
      'Подтвердите почту для входа в Chess Platform. Ссылка действует 24 часа:',
      `${clientUrl}/confirm-email?token=${token}`,
      '',
      'Если вы не регистрировались, проигнорируйте письмо.',
    ].join('\n'),
  };
}

export function passwordResetEmail(clientUrl: string, token: string): EmailContent {
  return {
    subject: 'Сброс пароля',
    body: [
      'Здравствуйте!',
      '',
      'Ссылка для смены пароля действует 30 минут:',
      `${clientUrl}/reset-password?token=${token}`,
      '',
      'Если вы не запрашивали сброс, проигнорируйте письмо.',
    ].join('\n'),
  };
}

export function passwordChangedEmail(): EmailContent {
  return {
    subject: 'Пароль изменён',
    body: [
      'Пароль вашей учётной записи Chess Platform изменён.',
      '',
      'Все активные сессии завершены. Если это были не вы, восстановите доступ к почте.',
    ].join('\n'),
  };
}

export function emailTakenEmail(): EmailContent {
  return {
    subject: 'Адрес уже используется',
    body: [
      'На этот адрес уже зарегистрирована учётная запись Chess Platform.',
      '',
      'Если вы пытались зарегистрироваться повторно, используйте вход или восстановление пароля.',
    ].join('\n'),
  };
}
