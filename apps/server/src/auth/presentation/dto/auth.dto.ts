import { ApiProperty } from '@nestjs/swagger';
import { Equals, IsBoolean, IsEmail, IsNotEmpty, IsString, Matches } from 'class-validator';

import { PASSWORD_REGEX, USERNAME_REGEX } from '@/auth/application/auth.constants';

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

export class DeleteAccountDto {
  @ApiProperty({ description: 'Текущий пароль для подтверждения удаления' })
  @IsString()
  @IsNotEmpty({ message: 'Укажите пароль' })
  password: string;
}
