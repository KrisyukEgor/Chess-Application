import { FriendsPanel } from '@/features/friends';
import { ru } from '@/shared/i18n';

export function FriendsPage() {
  return (
    <div className="page page--wide">
      <h1 className="page-title">{ru.friends.bookTitle}</h1>
      <FriendsPanel />
    </div>
  );
}
