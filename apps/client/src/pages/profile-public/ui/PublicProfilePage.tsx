import { Link, useParams } from 'react-router-dom';

import { PublicProfile } from '@/features/profile';
import { ru } from '@/shared/i18n';

export function PublicProfilePage() {
  const { id = '' } = useParams();
  return (
    <div className="page page--wide">
      <h1 className="page-title">{ru.profile.public}</h1>
      <PublicProfile id={id} />
      <Link
        className="button button--ghost button--small"
        style={{ justifySelf: 'start' }}
        to="/friends"
      >
        ← {ru.nav.friends}
      </Link>
    </div>
  );
}
