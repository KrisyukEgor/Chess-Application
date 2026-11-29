import type { NotificationSettingsDto, NotificationType } from '@chess/shared';
import { useEffect, useState } from 'react';

import {
  useNotificationActions,
  useNotifications,
  useNotificationSettings,
} from '@/features/notifications/model/use-notifications';
import { getLocale, ru } from '@/shared/i18n';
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

function formatTime(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '—';
  return date.toLocaleString(getLocale() === 'en' ? 'en-US' : 'ru-RU', {
    day: 'numeric',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function NotificationsPanel() {
  const { data, isLoading, error } = useNotifications();
  const settings = useNotificationSettings();
  const actions = useNotificationActions();
  const [permission, setPermission] = useState<BrowserNotificationPermission>(
    browserNotificationPermission(),
  );
  const unread = data?.items.filter((item) => !item.read).length ?? 0;

  const resetSettings = actions.settings.reset;
  useEffect(() => {
    if (!actions.settings.isSuccess) return;
    const timer = window.setTimeout(() => resetSettings(), 2000);
    return () => window.clearTimeout(timer);
  }, [actions.settings.isSuccess, resetSettings]);

  return (
    <div className="notifications-journal">
      <div className="journal-head">
        <div>
          <h2 className="panel__title">{ru.notifications.title}</h2>
          <p className="journal-count">
            {unread > 0 ? ru.notifications.newCount(unread) : ru.notifications.empty}
          </p>
        </div>
        <button
          className="button button--ghost button--small"
          type="button"
          disabled={actions.readAll.isPending || unread === 0}
          onClick={() => actions.readAll.mutate()}
        >
          {ru.notifications.readAll}
        </button>
      </div>

      {isLoading && <p className="page-loader">{ru.common.loading}</p>}
      {error && (
        <p className="alert alert--error" role="alert">
          {ru.common.unknownError}
        </p>
      )}

      {data?.items.length === 0 && (
        <p className="journal-empty">
          {ru.notifications.emptyHint}
        </p>
      )}

      {data?.items.map((item) => (
        <article className={`journal-row${item.read ? '' : ' journal-row--unread'}`} key={item.id}>
          <span className="journal-row__dot" aria-hidden="true" />
          <div className="journal-row__body">
            <strong>{item.title}</strong>
            <p>{item.body}</p>
          </div>
          <time className="journal-row__time">{formatTime(item.createdAt)}</time>
          <div className="journal-row__actions">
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
        </article>
      ))}

      <details className="notification-settings">
        <summary>{ru.notifications.configure}</summary>
        <div className="settings-grid">
          {TYPES.map((type) => (
            <label className="checkbox" key={type}>
              <input
                type="checkbox"
                disabled={!settings.data || settings.isPending || actions.settings.isPending}
                checked={settings.data?.[type] ?? false}
                onChange={(event) =>
                  actions.settings.mutate({
                    [type]: event.target.checked,
                  } as Partial<NotificationSettingsDto>)
                }
              />
              {ru.notifications.types[type]}
            </label>
          ))}
        </div>
        {actions.settings.isSuccess && (
          <p className="alert alert--success">{ru.notifications.saved}</p>
        )}
        {actions.settings.error && (
          <p className="alert alert--error" role="alert">
            {ru.common.unknownError}
          </p>
        )}

        <h3 className="field__label">{ru.notifications.browser}</h3>
        {permission === 'granted' && <p className="alert alert--success">{ru.notifications.browserOn}</p>}
        {permission === 'denied' && (
          <p className="alert alert--error" role="alert">
            {ru.notifications.browserDenied}
          </p>
        )}
        {permission === 'unsupported' && (
          <p className="room-hint">{ru.notifications.browserUnsupported}</p>
        )}
        {permission === 'default' && (
          <button
            className="button button--ghost button--small"
            type="button"
            onClick={async () => setPermission(await requestBrowserNotifications())}
          >
            {ru.notifications.browserEnable}
          </button>
        )}
      </details>
    </div>
  );
}
