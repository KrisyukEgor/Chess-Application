import { useEffect, useRef } from 'react';
import { useForm } from 'react-hook-form';

import type { HistoryListParams } from '@/entities/history';
import { serializeListParams } from '@/features/history/model/journal';
import { ru } from '@/shared/i18n';

import styles from './HistoryList.module.css';
import { PgnExportButton } from './HistoryPgnActions';

type Filters = {
  result: '' | 'win' | 'loss' | 'draw';
  category: '' | 'bullet' | 'blitz' | 'rapid';
  color: '' | 'w' | 'b';
  opponent: string;
  from: string;
  to: string;
};

type FilterKey = Exclude<keyof HistoryListParams, 'page'>;

type Props = {
  params: HistoryListParams;
  onApply: (search: string) => void;
  onClear: () => void;
  onExportError: (message: string) => void;
};

function toFilters(params: HistoryListParams): Filters {
  return {
    result: params.result ?? '',
    category: params.category ?? '',
    color: params.color ?? '',
    opponent: params.opponent ?? '',
    from: params.from ?? '',
    to: params.to ?? '',
  };
}

export function HistoryFilters({ params, onApply, onClear, onExportError }: Props) {
  const { register, handleSubmit, reset } = useForm<Filters>({ defaultValues: toFilters(params) });
  const filtersRef = useRef<HTMLDetailsElement>(null);
  const applied = chips(params);

  useEffect(() => reset(toFilters(params)), [params, reset]);

  const apply = handleSubmit((values) => {
    onApply(
      serializeListParams({
        ...params,
        page: 1,
        result: values.result || undefined,
        category: values.category || undefined,
        color: values.color || undefined,
        opponent: values.opponent || undefined,
        from: values.from || undefined,
        to: values.to || undefined,
      }),
    );
    if (filtersRef.current) filtersRef.current.open = false;
  });

  const clear = () => {
    reset(toFilters({}));
    onClear();
  };

  return (
    <details className={styles.journalFilter} ref={filtersRef}>
      <summary className={styles.journalFilterToggle}>
        {ru.history.filters}
        {applied.length > 0 && <span className={styles.journalFilterCount}>{applied.length}</span>}
      </summary>
      <form className={styles.journalFilterForm} onSubmit={apply}>
        <label className="field">
          <span className="field__label">{ru.history.result}</span>
          <select className="field__input" {...register('result')}>
            <option value="">{ru.history.all}</option>
            <option value="win">{ru.history.win}</option>
            <option value="loss">{ru.history.loss}</option>
            <option value="draw">{ru.history.draw}</option>
          </select>
        </label>
        <label className="field">
          <span className="field__label">{ru.history.category}</span>
          <select className="field__input" {...register('category')}>
            <option value="">{ru.history.all}</option>
            <option value="bullet">{ru.profile.bullet}</option>
            <option value="blitz">{ru.profile.blitz}</option>
            <option value="rapid">{ru.profile.rapid}</option>
          </select>
        </label>
        <label className="field">
          <span className="field__label">{ru.history.color}</span>
          <select className="field__input" {...register('color')}>
            <option value="">{ru.history.all}</option>
            <option value="w">{ru.room.white}</option>
            <option value="b">{ru.room.black}</option>
          </select>
        </label>
        <label className="field">
          <span className="field__label">{ru.history.opponent}</span>
          <input className="field__input" {...register('opponent')} />
        </label>
        <label className="field">
          <span className="field__label">{ru.history.from}</span>
          <input className="field__input" type="date" {...register('from')} />
        </label>
        <label className="field">
          <span className="field__label">{ru.history.to}</span>
          <input className="field__input" type="date" {...register('to')} />
        </label>
        <div className={['actions', styles.journalFilterActions].filter(Boolean).join(" ")}>
          <button className="button button--small" type="submit">
            {ru.history.apply}
          </button>
          <button className="button button--ghost button--small" type="button" onClick={clear}>
            {ru.history.reset}
          </button>
          <PgnExportButton params={params} onError={onExportError} />
        </div>
      </form>
    </details>
  );
}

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
        <button className={[styles.journalChip, styles.journalChipReset].filter(Boolean).join(" ")} type="button" onClick={onClear}>
          {ru.history.resetAll}
        </button>
      </li>
    </ul>
  );
}
