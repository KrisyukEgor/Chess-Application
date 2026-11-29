import { Link } from 'react-router-dom';

import { useSession } from '@/entities/user';
import { SessionsPanel } from '@/features/sessions';
import { ru } from '@/shared/i18n';

export function HomePage() {
  const { data: user } = useSession();

  if (!user) {
    return null;
  }

  return (
    <div className="page page--wide home-canvas" data-mode="board">
      <section className="home-hero">
        <div className="hub-heading">
          <h1 className="page-title">
            {ru.home.yourTable} {user.username}
          </h1>
          <p className="hub-subtitle">{ru.room.hubSubtitle}</p>
        </div>
        <Link className="button button--large" to="/room">
          {ru.home.play}
        </Link>
      </section>

      <aside className="home-ledger" aria-label={ru.home.title}>
        <div className="home-ledger__row">
          <span>{ru.home.role}</span>
          <strong>{user.role === 'admin' ? ru.home.roleAdmin : ru.home.rolePlayer}</strong>
        </div>
        <div className="home-ledger__row">
          <span>{ru.home.email}</span>
          <strong>
            {user.email}{' '}
            {user.emailVerified && <span className="badge">{ru.home.verified}</span>}
          </strong>
        </div>
      </aside>

      <section className="home-routes">
        <h2 className="panel__title">{ru.home.tableRoutes}</h2>
        <div className="home-routes__group home-routes__group--table">
          <Link className="home-route home-route--wide" to="/room">
            {ru.home.play}
          </Link>
          <Link className="home-route" to="/history">
            {ru.home.history}
          </Link>
          <Link className="home-route" to="/friends">
            {ru.home.friends}
          </Link>
        </div>

        <h2 className="panel__title">{ru.home.deskRoutes}</h2>
        <div className="home-routes__group home-routes__group--desk">
          <Link className="home-route" to="/profile">
            {ru.home.profile}
          </Link>
          <Link className="home-route" to="/notifications">
            {ru.home.notifications}
          </Link>
          {user.role === 'admin' && (
            <Link className="home-route" to="/admin">
              {ru.home.admin}
            </Link>
          )}
        </div>
      </section>

      <details className="home-sessions">
        <summary>{ru.sessions.title}</summary>
        <SessionsPanel />
      </details>
    </div>
  );
}
