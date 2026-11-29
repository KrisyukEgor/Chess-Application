import { useEffect, useRef } from 'react';
import { Link } from 'react-router-dom';

import { useUnreadCount } from '@/features/notifications/model/use-notifications';
import { ru } from '@/shared/i18n';
import { showBrowserNotification } from '@/shared/lib/browser-notifications';

export function NotificationBell() {
  const { data } = useUnreadCount();
  const count = data?.count ?? 0;
  const previous = useRef(count);

  useEffect(() => {
    if (count > previous.current && document.hidden) {
      showBrowserNotification(ru.appName, ru.notifications.newCount(count));
    }
    previous.current = count;
  }, [count]);

  return (
    <Link className="notification-bell" to="/notifications">
      {ru.notifications.title}
      {count > 0 && <span className="badge">{count}</span>}
    </Link>
  );
}
