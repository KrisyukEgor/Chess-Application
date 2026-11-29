import { Link } from 'react-router-dom';

import { useSession } from '@/entities/user';
import { LogoutAllButton, LogoutButton } from '@/features/logout';
import { SessionsPanel } from '@/features/sessions';
import { ru } from '@/shared/i18n';

export function HomePage() {
  const { data: user } = useSession();

  if (!user) {
    return null;
  }

  return (
    <div className="page">
      <section className="panel dashboard__hero">
        <div className="hub-heading">
          <h1 className="page-title">{ru.nav.home}</h1>
          <p className="hub-subtitle">{ru.room.hubSubtitle}</p>
        </div>
        <Link className="button button--large" to="/room">
          {ru.home.play}
        </Link>
        <dl className="profile">
          <dt>{ru.home.username}</dt>
          <dd>{user.username}</dd>
          <dt>{ru.home.email}</dt>
          <dd>
            {user.email}{' '}
            {user.emailVerified && <span className="badge">{ru.home.verified}</span>}
          </dd>
          <dt>{ru.home.role}</dt>
          <dd>{user.role === 'admin' ? ru.home.roleAdmin : ru.home.rolePlayer}</dd>
        </dl>
      </section>

      <section className="panel">
        <h2 className="panel__title">{ru.nav.sections}</h2>
        <div className="actions">
          <Link className="button button--ghost" to="/history">
            {ru.home.history}
          </Link>
          <Link className="button button--ghost" to="/friends">
            {ru.home.friends}
          </Link>
          <Link className="button button--ghost" to="/profile">
            {ru.home.profile}
          </Link>
          <Link className="button button--ghost" to="/notifications">
            {ru.home.notifications}
          </Link>
          {user.role === 'admin' && (
            <Link className="button button--ghost" to="/admin">
              {ru.home.admin}
            </Link>
          )}
          <LogoutButton />
          <LogoutAllButton />
        </div>
      </section>

      <SessionsPanel />
    </div>
  );
}
