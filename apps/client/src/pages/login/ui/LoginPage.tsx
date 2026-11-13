import { Navigate } from 'react-router-dom';

import { useSession } from '@/entities/user';
import { LoginForm } from '@/features/login';
import { ru } from '@/shared/i18n';
import { AuthCard, PageLoader } from '@/shared/ui';

export function LoginPage() {
  const session = useSession();

  if (session.isPending) {
    return <PageLoader />;
  }

  if (session.data) {
    return <Navigate to="/" replace />;
  }

  return (
    <AuthCard title={ru.login.title} subtitle={ru.login.subtitle}>
      <LoginForm />
    </AuthCard>
  );
}
