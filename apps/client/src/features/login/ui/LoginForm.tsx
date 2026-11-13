import { useForm } from 'react-hook-form';
import { Link } from 'react-router-dom';

import { useLogin } from '@/features/login/model/use-login';
import { ru } from '@/shared/i18n';
import { errorMessage } from '@/shared/lib';
import { Alert, Field } from '@/shared/ui';

interface LoginFormValues {
  login: string;
  password: string;
}

export function LoginForm() {
  const loginMutation = useLogin();
  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<LoginFormValues>();

  return (
    <form
      className="form"
      onSubmit={handleSubmit((values) => loginMutation.mutate(values))}
      noValidate
    >
      <Field
        id="login"
        label={ru.login.login}
        autoComplete="username"
        error={errors.login?.message}
        {...register('login', { required: 'Укажите почту или имя' })}
      />
      <Field
        id="password"
        type="password"
        label={ru.common.password}
        autoComplete="current-password"
        error={errors.password?.message}
        {...register('password', { required: 'Укажите пароль' })}
      />

      {loginMutation.isError && <Alert>{errorMessage(loginMutation.error)}</Alert>}

      <button className="button" type="submit" disabled={loginMutation.isPending}>
        {loginMutation.isPending ? ru.common.loading : ru.login.submit}
      </button>

      <div className="auth-links">
        <Link to="/forgot-password">{ru.login.forgot}</Link>
        <span>
          {ru.login.noAccount} <Link to="/register">{ru.login.register}</Link>
        </span>
      </div>
    </form>
  );
}
