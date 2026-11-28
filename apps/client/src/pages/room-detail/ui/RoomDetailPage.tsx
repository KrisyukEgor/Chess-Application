import { Link, useParams } from 'react-router-dom';

import { useGame } from '@/entities/game';
import { useRoom } from '@/entities/room';
import { useSession } from '@/entities/user';
import { GameView } from '@/features/game';
import { RoomActions } from '@/features/room-actions';
import { ApiError } from '@/shared/api';
import { ru } from '@/shared/i18n';

function errorText(error: unknown): string {
  return error instanceof ApiError ? error.message : ru.common.unknownError;
}

export function RoomDetailPage() {
  const { id } = useParams<{ id: string }>();
  const { data: room, isLoading, error } = useRoom(id);
  const { data: user } = useSession();
  const game = useGame(room?.gameId);

  if (isLoading) return <p className="page-loader">{ru.common.loading}</p>;

  if (!room || error) {
    return (
      <div className="page page--wide">
        <p className="alert alert--error" role="alert">
          {error ? errorText(error) : ru.room.notFound}
        </p>
        <Link className="button button--ghost" to="/room">
          {ru.room.back}
        </Link>
      </div>
    );
  }

  const finished = game.state?.status === 'finished';

  return (
    <div className="page page--wide">
      <div className="match-heading">
        <h1 className="page-title">{ru.room.title}</h1>
        <span className="match-code">{room.code}</span>
      </div>

      {room.gameId && game.state ? (
        <GameView
          state={game.state}
          room={room}
          userId={user?.id}
          connected={game.connected}
          error={game.error}
          clearError={game.clearError}
          send={game.send}
        />
      ) : (
        <div className="match-card match-card--setup">
          <div className="board-preview" aria-hidden="true">
            {Array.from({ length: 64 }, (_, index) => (
              <span
                key={index}
                className={
                  (Math.floor(index / 8) + (index % 8)) % 2 === 0
                    ? 'square square--light'
                    : 'square square--dark'
                }
              />
            ))}
          </div>
          <div className="match-panel">
            <h2 className="panel__title">
              {room.gameId ? ru.game.connecting : ru.room.waiting}
            </h2>
            <dl className="profile">
              <dt>{ru.room.white}</dt>
              <dd>{room.whitePlayerId ? ru.game.seated : ru.room.waiting}</dd>
              <dt>{ru.room.black}</dt>
              <dd>{room.blackPlayerId ? ru.game.seated : ru.room.waiting}</dd>
              <dt>{ru.room.time}</dt>
              <dd>
                {room.timeControl
                  ? `${room.timeControl.minutes} + ${room.timeControl.incrementSeconds}`
                  : '—'}
              </dd>
              <dt>{ru.room.rated}</dt>
              <dd>{room.rated ? ru.room.yes : ru.room.no}</dd>
              <dt>{ru.room.observers}</dt>
              <dd>{room.observers.length}</dd>
            </dl>
            <p className="room-hint">{ru.room.waitingHint}</p>
            <RoomActions room={room} userId={user?.id} finished={finished} />
            {game.error && (
              <p className="alert alert--error" role="alert">
                {game.error}
              </p>
            )}
          </div>
        </div>
      )}

      {finished && (
        <div className="match-footer">
          <RoomActions room={room} userId={user?.id} finished />
        </div>
      )}
    </div>
  );
}
