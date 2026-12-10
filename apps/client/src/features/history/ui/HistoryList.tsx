import { useEffect, useMemo, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';

import { parseListParams, serializeListParams } from '@/features/history/model/journal';
import { useHistoryPages } from '@/features/history/model/use-history';

import { AppliedFilters } from './AppliedFilters';
import { HistoryFilters } from './HistoryFilters';
import { HistoryGames } from './HistoryGames';
import styles from './HistoryList.module.css';
import { HistoryImport } from './HistoryPgnActions';

export function HistoryList() {
  const [searchParams, setSearchParams] = useSearchParams();
  const search = searchParams.toString();
  const params = useMemo(() => parseListParams(search), [search]);
  const page = params.page ?? 1;
  const list = useHistoryPages(params);
  const [exportError, setExportError] = useState('');
  const importRef = useRef<HTMLDetailsElement>(null);

  const { data, hasNextPage, isFetchingNextPage, fetchNextPage } = list;
  useEffect(() => {
    if (data && hasNextPage && !isFetchingNextPage && data.pages.length < page) {
      void fetchNextPage();
    }
  }, [data, hasNextPage, isFetchingNextPage, fetchNextPage, page]);

  const onApply = (next: string) => setSearchParams(next);
  const onClear = () => setSearchParams('');
  const onPageChange = (next: number) =>
    setSearchParams(serializeListParams({ ...params, page: next }));

  return (
    <div className={styles.journalGamesPage}>
      <div className={styles.journalToolbar}>
        <HistoryFilters
          params={params}
          onApply={onApply}
          onClear={onClear}
          onExportError={setExportError}
        />
        <HistoryImport importRef={importRef} />
      </div>

      <AppliedFilters params={params} onApply={onApply} onClear={onClear} />

      {exportError && <p className="alert alert--error" role="alert">{exportError}</p>}
      <HistoryGames list={list} params={params} onPageChange={onPageChange} importRef={importRef} />
    </div>
  );
}