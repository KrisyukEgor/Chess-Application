import { useEffect, useRef } from 'react';
import { Link } from 'react-router-dom';

import { useUnreadCount } from '@/features/notifications/model/use-notifications';
import { ru } from '@/shared/i18n';
import { showBrowserNotification } from '@/shared/lib/browser-notifications';

import styles from './NotificationBell.module.css';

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

  const label =
    count > 0 ? `${ru.notifications.title}. ${ru.notifications.newCount(count)}` : ru.notifications.title;

  return (
    <Link className={styles.bell} to="/notifications" aria-label={label}>
      <svg className={styles.icon} viewBox="0 0 24 24" fill="none" aria-hidden="true">
        <path
          d="M6 8a6 6 0 1 1 12 0c0 7 3 9 3 9H3s3-2 3-9M10.3 21a1.94 1.94 0 0 0 3.4 0"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
      {count > 0 && (
        <span className={styles.badge} aria-hidden="true">
          {count}
        </span>
      )}
    </Link>
  );
}
