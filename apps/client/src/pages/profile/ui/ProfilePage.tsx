import { ProfilePanel } from '@/features/profile';
import { ru } from '@/shared/i18n';

export function ProfilePage() {
  return (
    <div className="page page--wide">
      <h1 className="page-title">{ru.profile.title}</h1>
      <ProfilePanel />
    </div>
  );
}
