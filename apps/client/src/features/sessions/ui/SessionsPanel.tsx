import { useRevokeSession, useSessions } from '@/features/sessions/model/use-sessions';
import { getLocale, ru } from '@/shared/i18n';
import { errorMessage } from '@/shared/lib';

import styles from './SessionsPanel.module.css';

function formatSessionDate(value: string, locale: string): string {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return new Intl.DateTimeFormat(locale, {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(date);
}

export function SessionsPanel() {
  const sessionsQuery = useSessions();
  const revokeMutation = useRevokeSession();
  const locale = getLocale();
  const sessions = sessionsQuery.data ?? [];
  const revokingId = revokeMutation.isPending ? revokeMutation.variables : undefined;

  return (
    <section className={styles.card} aria-labelledby="sessions-title">
      <div className={styles.head}>
        <h2 className={styles.title} id="sessions-title">
          {ru.sessions.title}
        </h2>
      </div>

      {sessionsQuery.isPending && (
        <p className={styles.status} role="status">
          {ru.common.loading}
        </p>
      )}

      {sessionsQuery.isError && (
        <div className={styles.error}>
          <p className={styles.alert} role="alert">
            {errorMessage(sessionsQuery.error)}
          </p>
          <button
            className="button button--ghost"
            type="button"
            onClick={() => void sessionsQuery.refetch()}
          >
            {ru.common.retry}
          </button>
        </div>
      )}

      {sessionsQuery.data && sessions.length === 0 && (
        <p className={styles.status}>{ru.sessions.empty}</p>
      )}

      {sessionsQuery.data && sessions.length > 0 && (
        <ul className={styles.list}>
          {sessions.map((session) => (
            <li className={styles.item} key={session.id}>
              <div className={styles.meta}>
                <span className={styles.device}>
                  {session.userAgent ?? ru.sessions.unknownDevice}
                </span>
                <span className={styles.date}>
                  {formatSessionDate(session.lastUsedAt, locale)}
                </span>
              </div>
              {session.current ? (
                <span className={styles.current}>{ru.sessions.current}</span>
              ) : (
                <button
                  type="button"
                  className="button button--ghost"
                  disabled={revokeMutation.isPending}
                  onClick={() => revokeMutation.mutate(session.id)}
                >
                  {revokingId === session.id ? ru.common.loading : ru.sessions.revoke}
                </button>
              )}
            </li>
          ))}
        </ul>
      )}

      {revokeMutation.isError && (
        <p className={styles.alert} role="alert">
          {errorMessage(revokeMutation.error)}
        </p>
      )}
    </section>
  );
}
