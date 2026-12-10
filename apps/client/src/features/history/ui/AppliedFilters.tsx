import type { HistoryListParams } from '@/entities/history';
import { serializeListParams } from '@/features/history/model/journal';
import { ru } from '@/shared/i18n';

import styles from './HistoryList.module.css';

type FilterKey = Exclude<keyof HistoryListParams, 'page'>;

type AppliedProps = {
  params: HistoryListParams;
  onApply: (search: string) => void;
  onClear: () => void;
};

function chips(params: HistoryListParams): { key: FilterKey; label: string }[] {
  const result: { key: FilterKey; label: string }[] = [];
  if (params.result) result.push({ key: 'result', label: ru.history[params.result] });
  if (params.category) {
    result.push({
      key: 'category',
      label: `${ru.history.category}: ${ru.profile[params.category]}`,
    });
  }
  if (params.color) {
    result.push({
      key: 'color',
      label: `${ru.history.color}: ${params.color === 'w' ? ru.room.white : ru.room.black}`,
    });
  }
  if (params.opponent) {
    result.push({ key: 'opponent', label: `${ru.history.opponent}: ${params.opponent}` });
  }
  if (params.from) result.push({ key: 'from', label: `${ru.history.from}: ${params.from}` });
  if (params.to) result.push({ key: 'to', label: `${ru.history.to}: ${params.to}` });
  return result;
}

export function countApplied(params: HistoryListParams): number {
  return chips(params).length;
}

export function AppliedFilters({ params, onApply, onClear }: AppliedProps) {
  const applied = chips(params);
  const removeFilter = (key: FilterKey) => {
    const next: HistoryListParams = { ...params, page: 1 };
    delete next[key];
    onApply(serializeListParams(next));
  };

  if (applied.length === 0) return null;

  return (
    <ul className={styles.journalChips} aria-label={ru.history.appliedFilters}>
      {applied.map((chip) => (
        <li key={chip.key}>
          <button
            className={styles.journalChip}
            type="button"
            aria-label={`${ru.history.removeFilter}: ${chip.label}`}
            onClick={() => removeFilter(chip.key)}
          >
            {chip.label}
            <span aria-hidden="true">×</span>
          </button>
        </li>
      ))}
      <li>
        <button
          className={[styles.journalChip, styles.journalChipReset].filter(Boolean).join(' ')}
          type="button"
          onClick={onClear}
        >
          {ru.history.resetAll}
        </button>
      </li>
    </ul>
  );
}
