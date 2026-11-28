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
      <section className="panel">
        <h1 className="panel__title">{ru.home.title}</h1>
        <dl className="profile">
          <dt>{ru.home.username}</dt>
          <dd>{user.username}</dd>
          <dt>{ru.home.email}</dt>
          <dd>
            {user.email} <span className="badge">{ru.home.verified}</span>
          </dd>
          <dt>{ru.home.role}</dt>
          <dd>{user.role === 'admin' ? ru.home.roleAdmin : ru.home.rolePlayer}</dd>
        </dl>
        <div className="actions">
          <Link className="button" to="/room">
            {ru.home.play}
          </Link>
          <LogoutButton />
          <LogoutAllButton />
        </div>
      </section>

      <SessionsPanel />
    </div>
  );
}
