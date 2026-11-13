import { Navigate, Outlet } from 'react-router-dom';

import { useSession } from '@/entities/user';
import { PageLoader } from '@/shared/ui';

export function RequireSession() {
  const session = useSession();

  if (session.isPending) {
    return <PageLoader />;
  }

  if (!session.data) {
    return <Navigate to="/login" replace />;
  }

  return <Outlet />;
}
