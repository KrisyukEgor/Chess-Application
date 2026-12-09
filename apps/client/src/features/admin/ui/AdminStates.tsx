import { ru } from '@/shared/i18n';

export function ZoneError({ message, onRetry }: { message: string; onRetry: () => void }) {
  return (
    <div className="admin-ledger-error" role="alert">
      <span>{message}</span>
      <button className="button button--ghost button--small" type="button" onClick={onRetry}>
        {ru.admin.retry}
      </button>
    </div>
  );
}

export function SkeletonRows() {
  return (
    <>
      {[0, 1, 2].map((row) => (
        <div className="skeleton-row" aria-hidden="true" key={row}>
          <span />
          <span />
          <span />
        </div>
      ))}
    </>
  );
}

export function EmptyJournal({
  message,
  canExtendPeriod,
  onExtendPeriod,
}: {
  message: string;
  canExtendPeriod: boolean;
  onExtendPeriod: () => void;
}) {
  return (
    <div className="admin-ledger-empty">
      <p>{message}</p>
      {canExtendPeriod && (
        <button
          className="button button--ghost button--small"
          type="button"
          onClick={onExtendPeriod}
        >
          {ru.admin.periodDays(30)}
        </button>
      )}
    </div>
  );
}
