import { AdminPanel } from '@/features/admin';
import { ru } from '@/shared/i18n';

export function AdminPage() {
  return (
    <div className="page page--wide">
      <header className="hub-heading">
        <div>
          <h1 className="page-title">{ru.admin.title}</h1>
          <p className="room-hint">{ru.admin.subtitle}</p>
        </div>
      </header>
      <AdminPanel />
    </div>
  );
}
