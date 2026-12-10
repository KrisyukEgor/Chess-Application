import type { GameHistoryItemDto } from '@chess/shared';
import type { RefObject } from 'react';
import { Link } from 'react-router-dom';

import type { HistoryListParams } from '@/entities/history';
import { groupByMonth, serializeListParams, shortDate } from '@/features/history/model/journal';
import { useHistoryPages } from '@/features/history/model/use-history';
import { getLocale, ru } from '@/shared/i18n';

import styles from './HistoryList.module.css';

type Props = {
  list: ReturnType<typeof useHistoryPages>;
  params: HistoryListParams;
  onPageChange: (page: number) => void;
  importRef: RefObject<HTMLDetailsElement | null>;
};

function opponentName(game: GameHistoryItemDto): string {
  return game.myColor === 'w'
    ? (game.blackName ?? game.blackPlayerId ?? '—')
    : (game.whiteName ?? game.whitePlayerId ?? '—');
}

export function HistoryGames({ list, params, onPageChange, importRef }: Props) {
  const { data, hasNextPage, isFetchingNextPage, isLoading, error } = list;
  const page = params.page ?? 1;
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
    <>
      {isLoading && <p className="page-loader">{ru.common.loading}</p>}
      {error && <p className="alert alert--error" role="alert">{ru.common.unknownError}</p>}

      {data && items.length === 0 && !isLoading && (
        <section className={styles.journalBlank}>
          <h2 className={styles.journalBlankTitle}>{ru.history.emptyTitle}</h2>
          <p className={styles.journalBlankHint}>{ru.history.emptyHint}</p>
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
        <div className={styles.journalGames}>
          {groups.map((group) => (
            <section className={styles.journalMonth} key={group.key}>
              <h2 className={styles.journalMonthLabel}>{group.label}</h2>
              <div className={styles.journalMonthEntries}>
                {group.items.map((game, index) => (
                  <Link
                    className={`journal-game journal-game--${game.result}${index === 0 ? ' journal-game--lead' : ''}`}
                    key={game.id}
                    to={detailPath(game.id)}
                  >
                    <time className={styles.journalGameDate} dateTime={game.startedAt}>
                      {shortDate(game.startedAt)}
                    </time>
                    <span className={styles.journalGameBody}>
                      <span className={styles.journalGameTop}>
                        <strong className={styles.journalGameOpponent}>{opponentName(game)}</strong>
                        <span className={`journal-game__result journal-game__result--${game.result}`}>
                          {ru.history[game.result]}
                        </span>
                      </span>
                      <span className={styles.journalGameMeta}>
                        {game.myColor === 'w' ? ru.room.white : ru.room.black} ·{' '}
                        {game.category ? ru.profile[game.category] : '—'} · {game.plies}{' '}
                        {ru.history.plies}
                        {game.isImported && (
                          <span className={styles.journalGameImported}> · {ru.history.importedNote}</span>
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
              className={['button', 'button--ghost', styles.journalMore].filter(Boolean).join(" ")}
              type="button"
              disabled={isFetchingNextPage}
              onClick={() => onPageChange(page + 1)}
            >
              {ru.history.showMore(data.pages[0]?.total ?? 0)}
            </button>
          )}
        </div>
      )}
    </>
  );
}