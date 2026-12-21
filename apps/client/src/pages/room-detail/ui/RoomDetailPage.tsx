import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';

import { useGame } from '@/entities/game';
import { useRoom } from '@/entities/room';
import { useSession } from '@/entities/user';
import { GameView } from '@/features/game';
import { RoomActions } from '@/features/room-actions';
import { ApiError } from '@/shared/api';
import { ru } from '@/shared/i18n';

import styles from './RoomDetailPage.module.css';

function errorText(error: unknown): string {
  return error instanceof ApiError ? error.message : ru.common.unknownError;
}

export function RoomDetailPage() {
  const { id } = useParams<{ id: string }>();
  const { data: room, isLoading, error } = useRoom(id);
  const { data: user } = useSession();
  const game = useGame(room?.gameId);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!copied) return;
    const timer = window.setTimeout(() => setCopied(false), 1500);
    return () => window.clearTimeout(timer);
  }, [copied]);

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
    <div className={`page page--wide ${styles.page}`}>
      {!game.state && game.error && (
        <p className="alert alert--error" role="alert">
          {game.error}
        </p>
      )}

      <div className={`match-heading ${styles.heading}`}>
        <div className={styles.headingMain}>
          <h1 className="page-title">{ru.room.title}</h1>
          <p className={styles.headingMeta}>
            <span>
              {ru.room.time}:{' '}
              <strong>
                {room.timeControl
                  ? `${room.timeControl.minutes} + ${room.timeControl.incrementSeconds}`
                  : '—'}
              </strong>
            </span>
            <span>
              {ru.room.observers}: <strong>{room.observers.length}</strong>
            </span>
          </p>
        </div>
        <button
          type="button"
          className={`match-code match-code--copy ${styles.codeButton}`}
          aria-label={copied ? ru.room.copied : ru.room.codeCopy}
          onClick={() => {
            void navigator.clipboard?.writeText(room.code);
            setCopied(true);
          }}
        >
          <span className={styles.codeLabel}>{ru.room.code}</span>
          <span className={styles.codeValue}>{room.code}</span>
          <span className={styles.codeState} aria-hidden="true">
            {copied ? ru.room.copied : '⧉'}
          </span>
        </button>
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
          getRttMs={game.getRttMs}
          heldActions={finished ? <RoomActions room={room} userId={user?.id} finished /> : undefined}
        />
      ) : (
        <div className="match-card match-card--setup">
          <div className="seat-column">
            <h2 className="panel__title">
              {room.gameId ? ru.game.connecting : ru.room.waiting}
            </h2>
            <div className="seats">
              {(['w', 'b'] as const).map((color) => {
                const taken = color === 'w' ? room.whitePlayerId : room.blackPlayerId;
                return (
                  <div
                    key={color}
                    className={`seat seat--${color}${taken ? ' seat--taken' : ''}`}
                  >
                    <span className="seat__swatch" aria-hidden="true" />
                    <span className="seat__label">
                      {color === 'w' ? ru.room.white : ru.room.black}
                    </span>
                    <span className="seat__state">
                      {taken ? ru.game.seated : ru.room.waiting}
                    </span>
                  </div>
                );
              })}
            </div>
            <p className="room-hint">{ru.room.waitingHint}</p>
          </div>
          <div className="match-panel">
            <dl className="profile">
              <dt>{ru.room.time}</dt>
              <dd>
                {room.timeControl
                  ? `${room.timeControl.minutes} + ${room.timeControl.incrementSeconds}`
                  : '—'}
              </dd>
              <dt>{ru.room.observers}</dt>
              <dd>{room.observers.length}</dd>
            </dl>
            <RoomActions room={room} userId={user?.id} finished={finished} />
          </div>
        </div>
      )}
    </div>
  );
}
