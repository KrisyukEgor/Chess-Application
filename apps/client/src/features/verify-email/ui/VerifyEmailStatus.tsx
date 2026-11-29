import { useEffect, useRef } from 'react';
import { Link } from 'react-router-dom';

import { useVerifyEmail } from '@/features/verify-email/model/use-verify-email';
import { ru } from '@/shared/i18n';

export function VerifyEmailStatus({ token }: { token: string | null }) {
  const verifyMutation = useVerifyEmail();
  const started = useRef(false);

  useEffect(() => {
    if (token && !started.current) {
      started.current = true;
      verifyMutation.mutate(token);
    }
  }, [token, verifyMutation]);

  const invalid = (
    <div className="auth-invalid">
      <p>{token ? ru.verify.invalid : ru.verify.missingToken}</p>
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

  if (!token || verifyMutation.isError) {
    return invalid;
  }

  if (verifyMutation.isSuccess) {
    return (
      <div className="auth-stamp">
        <p>{ru.verify.success}</p>
        <div className="auth-links">
          <Link to="/login">{ru.common.backToLogin}</Link>
        </div>
      </div>
    );
  }

  const steps = [ru.verify.step1, ru.verify.step2, ru.verify.step3];
  return (
    <ol className="auth-progress">
      {steps.map((step, index) => (
        <li
          key={step}
          className={
            index === 0 ? 'auth-progress__done' : index === 1 ? 'auth-progress__current' : ''
          }
        >
          {step}
        </li>
      ))}
    </ol>
  );
}
