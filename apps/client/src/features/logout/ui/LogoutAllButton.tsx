import { useNavigate } from 'react-router-dom';

import { useLogoutAll } from '@/features/logout/model/use-logout';
import { ru } from '@/shared/i18n';

export function LogoutAllButton() {
  const logoutAllMutation = useLogoutAll();
  const navigate = useNavigate();

  return (
    <button
      type="button"
      className="button button--danger"
      disabled={logoutAllMutation.isPending}
      onClick={() =>
        logoutAllMutation.mutate(undefined, {
          onSettled: () => navigate('/login', { replace: true }),
        })
      }
    >
      {ru.home.logoutAll}
    </button>
  );
}
