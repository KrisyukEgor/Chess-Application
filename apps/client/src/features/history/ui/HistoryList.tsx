import type { GameHistoryItemDto } from '@chess/shared';
import { useEffect, useMemo, useRef, useState } from 'react';
import { useForm } from 'react-hook-form';
import { Link, useSearchParams } from 'react-router-dom';

import { exportAllPgn, type HistoryListParams } from '@/entities/history';
import {
  groupByMonth,
  parseListParams,
  serializeListParams,
  shortDate,
} from '@/features/history/model/journal';
import { useHistoryPages, useImportPgn } from '@/features/history/model/use-history';
import { getLocale, ru } from '@/shared/i18n';

type Filters = {
  result: '' | 'win' | 'loss' | 'draw';
  category: '' | 'bullet' | 'blitz' | 'rapid';
  color: '' | 'w' | 'b';
  opponent: string;
  from: string;
  to: string;
};

type FilterKey = Exclude<keyof HistoryListParams, 'page'>;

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

function download(text: string, name: string): void {
  const url = URL.createObjectURL(new Blob([text], { type: 'text/plain' }));
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = name;
  anchor.click();
  URL.revokeObjectURL(url);
}

function opponentName(game: GameHistoryItemDto): string {
  return game.myColor === 'w'
    ? (game.blackName ?? game.blackPlayerId ?? '—')
    : (game.whiteName ?? game.whitePlayerId ?? '—');
}

export function HistoryList() {
  const [searchParams, setSearchParams] = useSearchParams();
  const search = searchParams.toString();
  const params = useMemo(() => parseListParams(search), [search]);
  const page = params.page ?? 1;
  const { register, handleSubmit, reset } = useForm<Filters>({ defaultValues: toFilters(params) });
  const list = useHistoryPages(params);
  const importing = useImportPgn();
  const [pgn, setPgn] = useState('');
  const [exportError, setExportError] = useState('');
  const filtersRef = useRef<HTMLDetailsElement>(null);
  const importRef = useRef<HTMLDetailsElement>(null);

  useEffect(() => reset(toFilters(params)), [params, reset]);

  const { data, hasNextPage, isFetchingNextPage, isLoading, error, fetchNextPage } = list;
  useEffect(() => {
    if (data && hasNextPage && !isFetchingNextPage && data.pages.length < page) {
      void fetchNextPage();
    }
  }, [data, hasNextPage, isFetchingNextPage, fetchNextPage, page]);

  const apply = handleSubmit((values) => {
    setSearchParams(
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

  const removeFilter = (key: FilterKey) => {
    const next: HistoryListParams = { ...params, page: 1 };
    delete next[key];
    setSearchParams(serializeListParams(next));
  };

  const chips: { key: FilterKey; label: string }[] = [];
  if (params.result) chips.push({ key: 'result', label: ru.history[params.result] });
  if (params.category) {
    chips.push({
      key: 'category',
      label: `${ru.history.category}: ${ru.profile[params.category]}`,
    });
  }
  if (params.color) {
    chips.push({
      key: 'color',
      label: `${ru.history.color}: ${params.color === 'w' ? ru.room.white : ru.room.black}`,
    });
  }
  if (params.opponent) {
    chips.push({ key: 'opponent', label: `${ru.history.opponent}: ${params.opponent}` });
  }
  if (params.from) chips.push({ key: 'from', label: `${ru.history.from}: ${params.from}` });
  if (params.to) chips.push({ key: 'to', label: `${ru.history.to}: ${params.to}` });

  const items = data?.pages.flatMap((result) => result.items) ?? [];
  const groups = groupByMonth(
    items,
    getLocale() === 'ru' ? 'ru-RU' : 'en-US',
    ru.history.undated,
  );
  const back = serializeListParams(params);
  const detailPath = (id: string) =>
    `/history/${id}${back ? `?back=${encodeURIComponent(back)}` : ''}`;

  return (
    <div className="journal-games-page">
      <div className="journal-toolbar">
        <details className="journal-filter" ref={filtersRef}>
          <summary className="journal-filter__toggle">
            {ru.history.filters}
            {chips.length > 0 && <span className="journal-filter__count">{chips.length}</span>}
          </summary>
          <form className="journal-filter__form" onSubmit={apply}>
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
            <div className="actions journal-filter__actions">
              <button className="button button--small" type="submit">
                {ru.history.apply}
              </button>
              <button
                className="button button--ghost button--small"
                type="button"
                onClick={() => {
                  reset(toFilters({}));
                  setSearchParams('');
                }}
              >
                {ru.history.reset}
              </button>
              <button
                className="button button--ghost button--small"
                type="button"
                onClick={() =>
                  exportAllPgn(params)
                    .then((text) => download(text, 'games.pgn'))
                    .catch(() => setExportError(ru.common.unknownError))
                }
              >
                {ru.history.exportAll}
              </button>
            </div>
          </form>
        </details>

        <details className="journal-import" ref={importRef}>
          <summary className="journal-import__toggle">{ru.history.importTitle}</summary>
          <div className="journal-import__body">
            <textarea
              className="field__input journal-import__text"
              value={pgn}
              onChange={(event) => setPgn(event.target.value)}
              placeholder={ru.history.importHint}
              rows={4}
            />
            <input
              className="field__input"
              type="file"
              accept=".pgn,.txt,text/plain"
              onChange={(event) => {
                const file = event.target.files?.[0];
                if (file) void file.text().then(setPgn);
              }}
            />
            <button
              className="button button--small"
              type="button"
              disabled={importing.isPending || !pgn.trim()}
              onClick={() => importing.mutate(pgn.trim(), { onSuccess: () => setPgn('') })}
            >
              {ru.history.import}
            </button>
            {importing.data && (
              <p className="alert alert--success" role="status">
                {ru.history.importedCount}: {importing.data.imported}
                {importing.data.errors.length > 0 &&
                  ` · ${importing.data.errors.map((issue) => `${issue.game}${issue.move ? `:${issue.move}` : ''}`).join(', ')}`}
              </p>
            )}
            {importing.error && <p className="alert alert--error" role="alert">{ru.common.unknownError}</p>}
          </div>
        </details>
      </div>

      {chips.length > 0 && (
        <ul className="journal-chips" aria-label={ru.history.appliedFilters}>
          {chips.map((chip) => (
            <li key={chip.key}>
              <button
                className="journal-chip"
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
            <button className="journal-chip journal-chip--reset" type="button" onClick={() => {
              reset(toFilters({}));
              setSearchParams('');
            }}>
              {ru.history.resetAll}
            </button>
          </li>
        </ul>
      )}

      {exportError && <p className="alert alert--error" role="alert">{exportError}</p>}
      {isLoading && <p className="page-loader">{ru.common.loading}</p>}
      {error && <p className="alert alert--error" role="alert">{ru.common.unknownError}</p>}

      {data && items.length === 0 && !isLoading && (
        <section className="journal-blank">
          <h2 className="journal-blank__title">{ru.history.emptyTitle}</h2>
          <p className="journal-blank__hint">{ru.history.emptyHint}</p>
          <div className="actions">
            <Link className="button" to="/room">
              {ru.history.playGame}
            </Link>
            <button
              className="button button--ghost"
              type="button"
              onClick={() => {
                if (importRef.current) importRef.current.open = true;
              }}
            >
              {ru.history.importTitle}
            </button>
          </div>
        </section>
      )}

      {data && items.length > 0 && (
        <div className="journal-games">
          {groups.map((group) => (
            <section className="journal-month" key={group.key}>
              <h2 className="journal-month__label">{group.label}</h2>
              <div className="journal-month__entries">
                {group.items.map((game, index) => (
                  <Link
                    className={`journal-game journal-game--${game.result}${index === 0 ? ' journal-game--lead' : ''}`}
                    key={game.id}
                    to={detailPath(game.id)}
                  >
                    <time className="journal-game__date" dateTime={game.startedAt}>
                      {shortDate(game.startedAt)}
                    </time>
                    <span className="journal-game__body">
                      <span className="journal-game__top">
                        <strong className="journal-game__opponent">{opponentName(game)}</strong>
                        <span className={`journal-game__result journal-game__result--${game.result}`}>
                          {ru.history[game.result]}
                        </span>
                      </span>
                      <span className="journal-game__meta">
                        {game.myColor === 'w' ? ru.room.white : ru.room.black} ·{' '}
                        {game.category ? ru.profile[game.category] : '—'} · {game.plies}{' '}
                        {ru.history.plies}
                        {game.isImported && (
                          <span className="journal-game__imported"> · {ru.history.importedNote}</span>
                        )}
                      </span>
                    </span>
                  </Link>
                ))}
              </div>
            </section>
          ))}
          {hasNextPage && (
            <button
              className="button button--ghost journal-more"
              type="button"
              disabled={isFetchingNextPage}
              onClick={() => setSearchParams(serializeListParams({ ...params, page: page + 1 }))}
            >
              {ru.history.showMore(data.pages[0]?.total ?? 0)}
            </button>
          )}
        </div>
      )}
    </div>
  );
}
