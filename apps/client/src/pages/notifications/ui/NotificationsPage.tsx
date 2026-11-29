import { NotificationsPanel } from '@/features/notifications';
import { ru } from '@/shared/i18n';

export function NotificationsPage() {
  return (
    <div className="page page--wide">
      <h1 className="page-title">{ru.notifications.title}</h1>
      <NotificationsPanel />
    </div>
  );
}
