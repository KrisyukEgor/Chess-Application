import type { NotificationSettingsDto, NotificationType } from '@chess/shared';
import { useState } from 'react';

import {
  useNotificationActions,
  useNotifications,
  useNotificationSettings,
} from '@/features/notifications/model/use-notifications';
import { ru } from '@/shared/i18n';
import {
  type BrowserNotificationPermission,
  browserNotificationPermission,
  requestBrowserNotifications,
} from '@/shared/lib/browser-notifications';

const TYPES: NotificationType[] = [
  'friend_request',
  'friend_accept',
  'game_start',
  'draw',
  'takeback',
  'rematch',
  'admin',
];

export function NotificationsPanel() {
  const { data, isLoading, error } = useNotifications();
  const settings = useNotificationSettings();
  const actions = useNotificationActions();
  const [permission, setPermission] = useState<BrowserNotificationPermission>(
    browserNotificationPermission(),
  );
  const hasUnread = Boolean(data?.items.some((item) => !item.read));

  return (
    <div className="notifications">
      <section className="panel">
        <div className="match-panel__head">
          <h2 className="panel__title">{ru.notifications.title}</h2>
          <button
            className="button button--ghost button--small"
            type="button"
            disabled={actions.readAll.isPending || !hasUnread}
            onClick={() => actions.readAll.mutate()}
          >
            {ru.notifications.readAll}
          </button>
        </div>
        {isLoading && <p className="page-loader">{ru.common.loading}</p>}
        {error && <p className="alert alert--error" role="alert">{ru.common.unknownError}</p>}
        {data?.items.length === 0 && <p className="room-hint">{ru.notifications.empty}</p>}
        {data?.items.map((item) => (
          <div className={`notification${item.read ? '' : ' notification--unread'}`} key={item.id}>
            <div>
              <strong>{ru.notifications.types[item.type]}</strong>
              <p>{item.body}</p>
              <span className="sessions__date">{item.createdAt.slice(0, 16).replace('T', ' ')}</span>
            </div>
            <div className="actions">
              {!item.read && (
                <button
                  className="button button--ghost button--small"
                  type="button"
                  onClick={() => actions.read.mutate(item.id)}
                >
                  {ru.notifications.read}
                </button>
              )}
              <button
                className="button button--ghost button--small"
                type="button"
                onClick={() => actions.remove.mutate(item.id)}
              >
                {ru.notifications.remove}
              </button>
            </div>
          </div>
        ))}
      </section>

      <section className="panel">
        <h2 className="panel__title">{ru.notifications.settings}</h2>
        {settings.isLoading && <p className="page-loader">{ru.common.loading}</p>}
        {settings.error && (
          <p className="alert alert--error" role="alert">{ru.common.unknownError}</p>
        )}
        {actions.settings.isSuccess && (
          <p className="alert alert--success">{ru.notifications.saved}</p>
        )}
        {actions.settings.error && (
          <p className="alert alert--error" role="alert">{ru.common.unknownError}</p>
        )}
        {TYPES.map((type) => (
          <label className="checkbox" key={type}>
            <input
              type="checkbox"
              disabled={!settings.data || settings.isPending || actions.settings.isPending}
              checked={settings.data?.[type] ?? false}
              onChange={(event) =>
                actions.settings.mutate({ [type]: event.target.checked } as Partial<NotificationSettingsDto>)
              }
            />
            {ru.notifications.types[type]}
          </label>
        ))}
      </section>

      <section className="panel">
        <h2 className="panel__title">{ru.notifications.browser}</h2>
        {permission === 'granted' && (
          <p className="alert alert--success">{ru.notifications.browserOn}</p>
        )}
        {permission === 'denied' && (
          <p className="alert alert--error" role="alert">{ru.notifications.browserDenied}</p>
        )}
        {permission === 'unsupported' && (
          <p className="room-hint">{ru.notifications.browserUnsupported}</p>
        )}
        {permission === 'default' && (
          <button
            className="button button--ghost"
            type="button"
            onClick={async () => setPermission(await requestBrowserNotifications())}
          >
            {ru.notifications.browserEnable}
          </button>
        )}
      </section>
    </div>
  );
}
