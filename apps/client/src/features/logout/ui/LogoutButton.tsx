import { useNavigate } from 'react-router-dom';

import { useLogout } from '@/features/logout/model/use-logout';
import { ru } from '@/shared/i18n';

export function LogoutButton() {
  const logoutMutation = useLogout();
  const navigate = useNavigate();

  return (
    <button
      type="button"
      className="button button--ghost"
      disabled={logoutMutation.isPending}
      onClick={() =>
        logoutMutation.mutate(undefined, {
          onSettled: () => navigate('/login', { replace: true }),
        })
      }
    >
      {ru.home.logout}
    </button>
  );
}
