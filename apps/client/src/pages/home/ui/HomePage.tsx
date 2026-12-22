import { Link } from 'react-router-dom';

import { useSession } from '@/entities/user';
import { SessionsPanel } from '@/features/sessions';
import { ru } from '@/shared/i18n';
import { ROUTES } from '@/shared/lib';

import styles from './HomePage.module.css';

export function HomePage() {
  const { data: user } = useSession();

  if (!user) {
    return null;
  }

  return (
    <div className={styles.page}>
      <section className={styles.hero}>
        <div className={styles.heading}>
          <h1 className={styles.title}>
            {ru.home.yourTable} {user.username}
          </h1>
          <p className={styles.subtitle}>{ru.room.hubSubtitle}</p>
        </div>
        <div className={styles.actions}>
          <Link className={`button button--large ${styles.primaryCta}`} to={ROUTES.room}>
            {ru.home.play}
          </Link>
          <Link className="button button--ghost button--large" to={ROUTES.history}>
            {ru.home.history}
          </Link>
        </div>
      </section>

      <div className={styles.grid}>
        <section className={styles.card} aria-labelledby="home-profile-title">
          <div className={styles.cardHead}>
            <h2 className={styles.cardTitle} id="home-profile-title">
              {ru.home.profile}
            </h2>
            <Link className="button button--ghost" to={ROUTES.profile}>
              {ru.home.openProfile}
            </Link>
          </div>
          <dl className={styles.ledger}>
            <div className={styles.row}>
              <dt className={styles.label}>{ru.home.role}</dt>
              <dd className={styles.value}>
                <strong>{user.role === 'admin' ? ru.home.roleAdmin : ru.home.rolePlayer}</strong>
              </dd>
            </div>
            <div className={styles.row}>
              <dt className={styles.label}>{ru.home.email}</dt>
              <dd className={`${styles.value} ${styles.valueWrap}`}>
                <strong className={styles.email}>{user.email}</strong>
                {user.emailVerified && <span className={styles.verified}>{ru.home.verified}</span>}
              </dd>
            </div>
          </dl>
        </section>

        <SessionsPanel />
      </div>
    </div>
  );
}
