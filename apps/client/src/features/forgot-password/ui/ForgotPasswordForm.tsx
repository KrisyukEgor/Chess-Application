import { useForm } from 'react-hook-form';
import { Link } from 'react-router-dom';

import { useForgotPassword } from '@/features/forgot-password/model/use-forgot-password';
import { ru } from '@/shared/i18n';
import { EMAIL_PATTERN, errorMessage } from '@/shared/lib';
import { Alert, Field } from '@/shared/ui';

interface ForgotPasswordValues {
  email: string;
}

export function ForgotPasswordForm() {
  const forgotMutation = useForgotPassword();
  const {
    register,
    handleSubmit,
    getValues,
    formState: { errors },
  } = useForm<ForgotPasswordValues>();

  if (forgotMutation.isSuccess) {
    return (
      <div className="auth-stamp">
        <p>{ru.forgot.done}</p>
        <button
          className="button button--ghost button--small"
          type="button"
          disabled={forgotMutation.isPending}
          onClick={() => forgotMutation.mutate(getValues('email'))}
        >
          {ru.forgot.resend}
        </button>
        <div className="auth-links">
          <Link to="/login">{ru.forgot.remembered}</Link>
        </div>
      </div>
    );
  }

  return (
    <form
      className="form"
      onSubmit={handleSubmit((values) => forgotMutation.mutate(values.email))}
      noValidate
    >
      <Field
        id="email"
        type="email"
        label={ru.common.email}
        autoComplete="email"
        error={errors.email?.message}
        {...register('email', {
          required: 'Укажите почту',
          pattern: { value: EMAIL_PATTERN, message: 'Некорректный адрес почты' },
        })}
      />

      {forgotMutation.isError && <Alert>{errorMessage(forgotMutation.error)}</Alert>}

      <button className="button" type="submit" disabled={forgotMutation.isPending}>
        {forgotMutation.isPending ? ru.common.loading : ru.forgot.submit}
      </button>

      <div className="auth-links">
        <Link to="/login">{ru.common.backToLogin}</Link>
      </div>
    </form>
  );
}
