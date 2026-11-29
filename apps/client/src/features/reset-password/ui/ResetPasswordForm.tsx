import { useForm } from 'react-hook-form';
import { Link } from 'react-router-dom';

import { useResetPassword } from '@/features/reset-password/model/use-reset-password';
import { ru } from '@/shared/i18n';
import { errorMessage, PASSWORD_PATTERN } from '@/shared/lib';
import { Alert, PasswordField } from '@/shared/ui';

interface ResetPasswordValues {
  password: string;
  passwordRepeat: string;
}

export function ResetPasswordForm({ token }: { token: string | null }) {
  const resetMutation = useResetPassword();
  const {
    register,
    handleSubmit,
    getValues,
    formState: { errors },
  } = useForm<ResetPasswordValues>();

  if (!token) {
    return (
      <div className="auth-invalid">
        <p>{ru.reset.invalid}</p>
        <div className="actions">
          <Link className="button" to="/forgot-password">
            {ru.forgot.title}
          </Link>
          <Link className="button button--ghost" to="/login">
            {ru.common.backToLogin}
          </Link>
        </div>
      </div>
    );
  }

  if (resetMutation.isSuccess) {
    return (
      <div className="auth-stamp">
        <p>{ru.reset.done}</p>
        <div className="auth-links">
          <Link to="/login">{ru.common.backToLogin}</Link>
        </div>
      </div>
    );
  }

  return (
    <form
      className="form"
      onSubmit={handleSubmit((values) =>
        resetMutation.mutate({ token, password: values.password }),
      )}
      noValidate
    >
      <p className="field__hint">{ru.reset.validity}</p>
      <PasswordField
        id="password"
        label={ru.common.password}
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

      {resetMutation.isError && <Alert>{errorMessage(resetMutation.error)}</Alert>}

      <button className="button" type="submit" disabled={resetMutation.isPending}>
        {resetMutation.isPending ? ru.common.loading : ru.reset.submit}
      </button>
    </form>
  );
}
