import { useEffect, useRef } from 'react';
import { Link } from 'react-router-dom';

import { useVerifyEmail } from '@/features/verify-email/model/use-verify-email';
import { ru } from '@/shared/i18n';
import { errorMessage } from '@/shared/lib';
import { Alert } from '@/shared/ui';

export function VerifyEmailStatus({ token }: { token: string | null }) {
  const verifyMutation = useVerifyEmail();
  const started = useRef(false);

  useEffect(() => {
    if (token && !started.current) {
      started.current = true;
      verifyMutation.mutate(token);
    }
  }, [token, verifyMutation]);

  if (!token) {
    return (
      <div className="form">
        <Alert>{ru.verify.missingToken}</Alert>
        <div className="auth-links">
          <Link to="/login">{ru.common.backToLogin}</Link>
          <Link to="/register">{ru.register.title}</Link>
        </div>
      </div>
    );
  }

  if (verifyMutation.isSuccess) {
    return (
      <div className="form">
        <Alert tone="success">{ru.verify.success}</Alert>
        <div className="auth-links">
          <Link to="/login">{ru.common.backToLogin}</Link>
        </div>
      </div>
    );
  }

  if (verifyMutation.isError) {
    return (
      <div className="form">
        <Alert>{errorMessage(verifyMutation.error)}</Alert>
        <div className="auth-links">
          <Link to="/login">{ru.common.backToLogin}</Link>
        </div>
      </div>
    );
  }

  return <p className="auth-card__subtitle">{ru.verify.loading}</p>;
}
