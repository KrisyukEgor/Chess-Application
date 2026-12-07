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
    <div className="page page--wide home-dashboard">
      <section className="home-hero">
        <div className="hub-heading">
          <h1 className="page-title">
            {ru.home.yourTable} {user.username}
          </h1>
          <p className="hub-subtitle">{ru.room.hubSubtitle}</p>
        </div>
        <div className="home-hero__actions">
          <Link className="button button--large" to="/room">
            {ru.home.play}
          </Link>
          <Link className="button button--ghost button--large" to="/history">
            {ru.home.history}
          </Link>
        </div>
      </section>

      <div className="home-grid">
        <aside className="home-card" aria-label={ru.home.title}>
          <div className="home-card__head">
            <h2 className="panel__title">{ru.home.profile}</h2>
            <Link className="button button--ghost button--small" to="/profile">
              {ru.nav.profile}
            </Link>
          </div>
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

        <section className="home-card">
          <h2 className="panel__title">{ru.sessions.title}</h2>
          <SessionsPanel />
        </section>
      </div>
    </div>
  );
}
