import { Link, useParams } from 'react-router-dom';

import { PublicProfile } from '@/features/profile';
import { ru } from '@/shared/i18n';

export function PublicProfilePage() {
  const { id = '' } = useParams();
  return (
    <div className="page page--wide profile-canvas" data-mode="sheet">
      <Link className="profile-back" to="/friends">
        ← {ru.nav.friends}
      </Link>
      <PublicProfile id={id} />
    </div>
  );
}
