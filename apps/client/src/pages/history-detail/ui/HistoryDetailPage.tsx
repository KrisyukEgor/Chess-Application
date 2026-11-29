import { Link, useParams, useSearchParams } from 'react-router-dom';

import {
  HistoryViewer,
  parseListParams,
  serializeListParams,
  useGameHistory,
} from '@/features/history';
import { ru } from '@/shared/i18n';

export function HistoryDetailPage() {
  const { id = '' } = useParams();
  const [searchParams] = useSearchParams();
  const back = serializeListParams(parseListParams(searchParams.get('back') ?? ''));
  const { data, isLoading, error } = useGameHistory(id);

  if (isLoading) return <p className="page-loader">{ru.common.loading}</p>;
  if (error || !data) return <p className="alert alert--error">{ru.common.unknownError}</p>;

  return (
    <div className="page page--wide">
      <div className="match-heading">
        <h1 className="page-title">{ru.history.viewer}</h1>
        <Link className="button button--ghost button--small" to={`/history${back ? `?${back}` : ''}`}>
          {ru.history.back}
        </Link>
      </div>
      <HistoryViewer detail={data} back={back} />
    </div>
  );
}
