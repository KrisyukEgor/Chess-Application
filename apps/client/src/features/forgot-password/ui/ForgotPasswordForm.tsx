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
    formState: { errors },
  } = useForm<ForgotPasswordValues>();

  if (forgotMutation.isSuccess) {
    return (
      <div className="form">
        <Alert tone="success">{ru.forgot.done}</Alert>
        <div className="auth-links">
          <Link to="/login">{ru.common.backToLogin}</Link>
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
