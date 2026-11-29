import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { Link } from 'react-router-dom';

import { exportAllPgn, type HistoryListParams } from '@/entities/history';
import { useHistory, useImportPgn } from '@/features/history/model/use-history';
import { ru } from '@/shared/i18n';

type Filters = {
  result: '' | 'win' | 'loss' | 'draw';
  category: '' | 'bullet' | 'blitz' | 'rapid';
  color: '' | 'w' | 'b';
  opponent: string;
  from: string;
  to: string;
};

function download(text: string, name: string): void {
  const url = URL.createObjectURL(new Blob([text], { type: 'text/plain' }));
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = name;
  anchor.click();
  URL.revokeObjectURL(url);
}

export function HistoryList() {
  const [params, setParams] = useState<HistoryListParams>({ page: 1 });
  const { register, handleSubmit, reset } = useForm<Filters>({
    defaultValues: {
      result: '',
      category: '',
      color: '',
      opponent: '',
      from: '',
      to: '',
    },
  });
  const { data, isLoading, error } = useHistory(params);
  const importing = useImportPgn();
  const [pgn, setPgn] = useState('');
  const [exportError, setExportError] = useState('');

  const apply = handleSubmit((values) => {
    setParams({
      page: 1,
      result: values.result || undefined,
      category: values.category || undefined,
      color: values.color || undefined,
      opponent: values.opponent || undefined,
      from: values.from || undefined,
      to: values.to || undefined,
    });
  });

  return (
    <div className="history">
      <form className="filter-form" onSubmit={apply}>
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
            <option value="bullet">Bullet</option>
            <option value="blitz">Blitz</option>
            <option value="rapid">Rapid</option>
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
        <div className="actions">
          <button className="button" type="submit">
            {ru.history.apply}
          </button>
          <button
            className="button button--ghost"
            type="button"
            onClick={() => {
              reset();
              setParams({ page: 1 });
            }}
          >
            {ru.history.reset}
          </button>
          <button
            className="button button--ghost"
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

      {exportError && <p className="alert alert--error" role="alert">{exportError}</p>}
      {isLoading && <p className="page-loader">{ru.common.loading}</p>}
      {error && <p className="alert alert--error" role="alert">{ru.common.unknownError}</p>}

      {data && (
        <>
          <div className="history-list">
            {data.items.length === 0 && <p className="room-hint">{ru.history.empty}</p>}
            {data.items.map((game) => (
              <Link className="history-item" key={game.id} to={`/history/${game.id}`}>
                <span className="history-item__date">
                  {game.startedAt ? game.startedAt.slice(0, 10) : '—'}
                </span>
                <span className="history-item__side">
                  {game.myColor === 'w' ? ru.room.white : ru.room.black}
                </span>
                <span className="history-item__opponent">
                  {game.myColor === 'w'
                    ? game.blackName ?? game.blackPlayerId ?? '—'
                    : game.whiteName ?? game.whitePlayerId ?? '—'}
                </span>
                <span className="history-item__result">{ru.history[game.result]}</span>
                <span className="history-item__meta">
                  {game.category ?? '—'} · {game.plies} {ru.history.plies}
                </span>
                {game.isImported && <span className="badge">{ru.history.imported}</span>}
              </Link>
            ))}
          </div>
          {data.pages > 1 && (
            <div className="actions">
              <button
                className="button button--ghost button--small"
                type="button"
                disabled={(params.page ?? 1) === 1}
                onClick={() => setParams((current) => ({ ...current, page: (current.page ?? 1) - 1 }))}
              >
                {ru.history.prev}
              </button>
              <span className="history-page">
                {params.page} / {data.pages}
              </span>
              <button
                className="button button--ghost button--small"
                type="button"
                disabled={(params.page ?? 1) >= data.pages}
                onClick={() => setParams((current) => ({ ...current, page: (current.page ?? 1) + 1 }))}
              >
                {ru.history.next}
              </button>
            </div>
          )}
        </>
      )}

      <section className="panel">
        <h2 className="panel__title">{ru.history.importTitle}</h2>
        <textarea
          className="field__input history-import"
          value={pgn}
          onChange={(event) => setPgn(event.target.value)}
          placeholder={ru.history.importHint}
          rows={6}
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
          className="button"
          type="button"
          disabled={importing.isPending || !pgn.trim()}
          onClick={() => importing.mutate(pgn)}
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
      </section>
    </div>
  );
}
