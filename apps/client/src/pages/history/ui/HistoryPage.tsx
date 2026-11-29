import { HistoryList } from '@/features/history';
import { ru } from '@/shared/i18n';

export function HistoryPage() {
  return (
    <div className="page page--wide">
      <h1 className="page-title">{ru.history.journalTitle}</h1>
      <HistoryList />
    </div>
  );
}
