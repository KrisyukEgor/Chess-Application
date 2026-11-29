import { Link, Navigate } from 'react-router-dom';

import { useSession } from '@/entities/user';
import { LoginForm } from '@/features/login';
import { ru } from '@/shared/i18n';
import { AuthCard } from '@/shared/ui';

export function LoginPage() {
  const session = useSession();

  const note = ru.login.tagline;
  const noteLinks = (
    <>
      <span>{ru.login.noAccount}</span>
      <Link to="/register">{ru.login.register}</Link>
    </>
  );

  if (session.data) {
    return <Navigate to="/" replace />;
  }

  return (
    <AuthCard
      variant="invitation"
      title={ru.login.title}
      subtitle={ru.login.subtitle}
      note={note}
      noteLinks={noteLinks}
    >
      {session.isPending ? (
        <div className="form-skeleton" aria-hidden="true">
          <span />
          <span />
          <span />
        </div>
      ) : (
        <LoginForm />
      )}
    </AuthCard>
  );
}
