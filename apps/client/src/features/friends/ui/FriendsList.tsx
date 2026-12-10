import type { FriendSummaryDto } from '@chess/shared';
import { useState } from 'react';

import { useFriendActions, useFriendGames } from '@/features/friends/model/use-friends';
import { ru } from '@/shared/i18n';

import styles from './FriendsPanel.module.css';

type Props = {
  friends: FriendSummaryDto[];
  onInvite: (target: { id: string; username: string }) => void;
  onFind: () => void;
};

const presenceClass: Record<'on' | 'game' | 'off', string> = {
  on: styles.friendEntryPresenceOn,
  game: styles.friendEntryPresenceGame,
  off: '',
};

export function FriendsList({ friends, onInvite, onFind }: Props) {
  const [expanded, setExpanded] = useState<string | null>(null);
  const games = useFriendGames(expanded);
  const actions = useFriendActions();

  return (
    <section className={styles.clubSection} id="club-club" aria-label={ru.friends.clubList}>
      <h2 className="panel__title">{ru.friends.clubList}</h2>
      {friends.length === 0 && (
        <div className={[styles.clubEmpty, styles.clubEmptyInline].filter(Boolean).join(" ")}>
          <p className={styles.clubEmptyText}>{ru.friends.emptyHint}</p>
          <button className="button button--ghost button--small" type="button" onClick={onFind}>
            {ru.friends.findPlayer}
          </button>
        </div>
      )}
      <div className={styles.clubRegister}>
        {friends.map((friend) => {
          const presence = friend.inGame ? 'game' : friend.online ? 'on' : 'off';
          const presenceLabel = friend.inGame
            ? ru.friends.inGame
            : friend.online
              ? ru.friends.online
              : ru.friends.offline;
          const isOpen = expanded === friend.id;

          return (
            <div className={styles.friendEntry} key={friend.id}>
              <div className={styles.friendEntryRow}>
                <button
                  className={styles.friendEntryName}
                  type="button"
                  aria-expanded={isOpen}
                  aria-controls={`games-${friend.id}`}
                  onClick={() => setExpanded(isOpen ? null : friend.id)}
                >
                  {friend.username}
                </button>
                <span className={`${styles.friendEntryPresence} ${presenceClass[presence] ?? ''}`}>
                  <span className={styles.friendEntryDot} aria-hidden="true" />
                  {presenceLabel}
                </span>
                <div className={styles.friendEntryActions}>
                  <button
                    className="button button--ghost button--small"
                    type="button"
                    onClick={() => actions.remove.mutate(friend.id)}
                  >
                    {ru.friends.remove}
                  </button>
                  <button
                    className="button button--ghost button--small"
                    type="button"
                    onClick={() => actions.block.mutate(friend.id)}
                  >
                    {ru.friends.block}
                  </button>
                </div>
              </div>
              {isOpen && (
                <div className={styles.friendEntryDetail} id={`games-${friend.id}`}>
                  <div className={styles.friendEntryDetailHead}>
                    <button
                      className="button button--small"
                      type="button"
                      onClick={() => onInvite(friend)}
                    >
                      {ru.friends.invite}
                    </button>
                    <span className={styles.friendEntryDetailLabel}>{ru.friends.friendGames}</span>
                  </div>
                  {games.isLoading && <p className="page-loader">{ru.common.loading}</p>}
                  {games.error && (
                    <p className="alert alert--error" role="alert">
                      {ru.common.unknownError}
                    </p>
                  )}
                  {games.data?.length === 0 && <p className="room-hint">{ru.friends.noGames}</p>}
                  {games.data?.map((game) => (
                    <div className={styles.friendEntryGame} key={game.id}>
                      <span className={[styles.friendEntryGameDate, 'tnum'].filter(Boolean).join(" ")}>
                        {game.startedAt?.slice(0, 10)}
                      </span>
                      <span>{ru.history[game.result]}</span>
                      <span className={styles.friendEntryGameMeta}>{game.category ?? '—'}</span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </section>
  );
}
