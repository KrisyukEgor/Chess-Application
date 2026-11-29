import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { Link } from 'react-router-dom';

import { useRegister } from '@/features/register/model/use-register';
import { ru } from '@/shared/i18n';
import { EMAIL_PATTERN, errorMessage, PASSWORD_PATTERN, USERNAME_PATTERN } from '@/shared/lib';
import { Alert, Field, PasswordField } from '@/shared/ui';

interface RegisterFormValues {
  email: string;
  username: string;
  password: string;
  passwordRepeat: string;
  consent: boolean;
}

export function RegisterForm() {
  const registerMutation = useRegister();
  const [step, setStep] = useState<1 | 2>(1);
  const {
    register,
    handleSubmit,
    getValues,
    trigger,
    formState: { errors },
  } = useForm<RegisterFormValues>();

  if (registerMutation.isSuccess) {
    return (
      <div className="auth-stamp">
        <p>{ru.register.done}</p>
        <div className="auth-links">
          <Link to="/login">{ru.common.backToLogin}</Link>
        </div>
      </div>
    );
  }

  const next = async () => {
    if (await trigger(['email', 'username'])) setStep(2);
  };

  return (
    <form
      className="form"
      onSubmit={handleSubmit((values) =>
        registerMutation.mutate({
          email: values.email,
          username: values.username,
          password: values.password,
          consent: values.consent,
        }),
      )}
      noValidate
    >
      <p className="form-step">
        {ru.register.step} {step} / 2
      </p>

      {step === 1 ? (
        <>
          <Field
            id="email"
            type="email"
            label={ru.register.email}
            autoComplete="email"
            error={errors.email?.message}
            {...register('email', {
              required: 'Укажите почту',
              pattern: { value: EMAIL_PATTERN, message: 'Некорректный адрес почты' },
            })}
          />
          <Field
            id="username"
            label={ru.register.username}
            autoComplete="username"
            error={errors.username?.message}
            {...register('username', {
              required: 'Укажите имя',
              pattern: {
                value: USERNAME_PATTERN,
                message: 'Имя: от 3 до 20 символов, латиница, цифры, _ и -',
              },
            })}
          />
          <button className="button" type="button" onClick={next}>
            {ru.register.continue}
          </button>
        </>
      ) : (
        <>
          <PasswordField
            id="password"
            label={ru.register.password}
            autoComplete="new-password"
            error={errors.password?.message}
            {...register('password', {
              required: 'Укажите пароль',
              pattern: {
                value: PASSWORD_PATTERN,
                message: 'Пароль: от 8 до 64 символов, обязательно буквы и цифры',
              },
            })}
          />
          <p className="field__hint">{ru.register.passwordHint}</p>
          <PasswordField
            id="passwordRepeat"
            label={ru.common.passwordRepeat}
            autoComplete="new-password"
            error={errors.passwordRepeat?.message}
            {...register('passwordRepeat', {
              required: 'Повторите пароль',
              validate: (value) => value === getValues('password') || 'Пароли не совпадают',
            })}
          />

          <label className="checkbox">
            <input
              type="checkbox"
              {...register('consent', { required: 'Нужно согласие на обработку данных' })}
            />
            <span>
              {ru.register.consent} <Link to="/privacy">{ru.register.privacyLink}</Link>
            </span>
          </label>
          {errors.consent && <span className="field__error">{errors.consent.message}</span>}

          {registerMutation.isError && <Alert>{errorMessage(registerMutation.error)}</Alert>}

          <div className="actions">
            <button className="button" type="submit" disabled={registerMutation.isPending}>
              {registerMutation.isPending ? ru.common.loading : ru.register.submit}
            </button>
            <button
              className="button button--ghost"
              type="button"
              onClick={() => setStep(1)}
            >
              {ru.register.back}
            </button>
          </div>
        </>
      )}
    </form>
  );
}
