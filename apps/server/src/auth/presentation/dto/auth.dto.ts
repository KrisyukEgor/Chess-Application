import { Equals, IsBoolean, IsEmail, IsNotEmpty, IsString, Matches } from 'class-validator';

const USERNAME_REGEX = /^[a-zA-Z0-9_-]{3,20}$/;
const PASSWORD_REGEX = /^(?=.*[A-Za-z])(?=.*\d).{8,64}$/;

export class RegisterDto {
  @IsEmail({}, { message: 'Некорректный адрес почты' })
  email: string;

  @IsString()
  @Matches(USERNAME_REGEX, {
    message: 'Имя: от 3 до 20 символов, латиница, цифры, _ и -',
  })
  username: string;

  @IsString()
  @Matches(PASSWORD_REGEX, {
    message: 'Пароль: от 8 до 64 символов, обязательно буквы и цифры',
  })
  password: string;

  @IsBoolean()
  @Equals(true, { message: 'Нужно согласие на обработку персональных данных' })
  consent: boolean;
}

export class LoginDto {
  @IsString()
  @IsNotEmpty({ message: 'Укажите почту или имя' })
  login: string;

  @IsString()
  @IsNotEmpty({ message: 'Укажите пароль' })
  password: string;
}

export class VerifyEmailDto {
  @IsString()
  @IsNotEmpty({ message: 'Ссылка недействительна' })
  token: string;
}

export class ForgotPasswordDto {
  @IsEmail({}, { message: 'Некорректный адрес почты' })
  email: string;
}

export class ResetPasswordDto {
  @IsString()
  @IsNotEmpty({ message: 'Ссылка недействительна' })
  token: string;

  @IsString()
  @Matches(PASSWORD_REGEX, {
    message: 'Пароль: от 8 до 64 символов, обязательно буквы и цифры',
  })
  password: string;
}
