import { useRevokeSession, useSessions } from '@/features/sessions/model/use-sessions';
import { ru } from '@/shared/i18n';
import { errorMessage } from '@/shared/lib';
import { Alert } from '@/shared/ui';

export function SessionsPanel() {
  const sessionsQuery = useSessions();
  const revokeMutation = useRevokeSession();

  return (
    <section className="panel">
      <h2 className="panel__title">{ru.sessions.title}</h2>

      {sessionsQuery.isPending && <p>{ru.common.loading}</p>}
      {sessionsQuery.isError && <Alert>{errorMessage(sessionsQuery.error)}</Alert>}

      {sessionsQuery.data && (
        <ul className="sessions">
          {sessionsQuery.data.map((session) => (
            <li className="sessions__item" key={session.id}>
              <div>
                <span className="sessions__device">
                  {session.userAgent ?? ru.sessions.unknownDevice}
                </span>
                <span className="sessions__date">
                  {new Date(session.lastUsedAt).toLocaleString('ru-RU')}
                </span>
              </div>
              {session.current ? (
                <span className="badge">{ru.sessions.current}</span>
              ) : (
                <button
                  type="button"
                  className="button button--ghost"
                  disabled={revokeMutation.isPending}
                  onClick={() => revokeMutation.mutate(session.id)}
                >
                  {ru.sessions.revoke}
                </button>
              )}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
