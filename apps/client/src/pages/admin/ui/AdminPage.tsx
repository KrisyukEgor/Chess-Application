import { AdminPanel } from '@/features/admin';
import { ru } from '@/shared/i18n';

export function AdminPage() {
  return (
    <div className="page page--wide">
      <h1 className="page-title">{ru.admin.title}</h1>
      <AdminPanel />
    </div>
  );
}
