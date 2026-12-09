import type { FriendSummaryDto } from '@chess/shared';
import { useState } from 'react';

import { useFriendActions, useFriendGames } from '@/features/friends/model/use-friends';
import { ru } from '@/shared/i18n';

type Props = {
  friends: FriendSummaryDto[];
  onInvite: (target: { id: string; username: string }) => void;
  onFind: () => void;
};

export function FriendsList({ friends, onInvite, onFind }: Props) {
  const [expanded, setExpanded] = useState<string | null>(null);
  const games = useFriendGames(expanded);
  const actions = useFriendActions();

  return (
    <section className="club-section" id="club-club" aria-label={ru.friends.clubList}>
      <h2 className="panel__title">{ru.friends.clubList}</h2>
      {friends.length === 0 && (
        <div className="club-empty club-empty--inline">
          <p className="club-empty__text">{ru.friends.emptyHint}</p>
          <button className="button button--ghost button--small" type="button" onClick={onFind}>
            {ru.friends.findPlayer}
          </button>
        </div>
      )}
      <div className="club-register">
        {friends.map((friend) => {
          const presence = friend.inGame ? 'game' : friend.online ? 'on' : 'off';
          const presenceLabel = friend.inGame
            ? ru.friends.inGame
            : friend.online
              ? ru.friends.online
              : ru.friends.offline;
          const isOpen = expanded === friend.id;

          return (
            <div className="friend-entry" key={friend.id}>
              <div className="friend-entry__row">
                <button
                  className="friend-entry__name"
                  type="button"
                  aria-expanded={isOpen}
                  aria-controls={`games-${friend.id}`}
                  onClick={() => setExpanded(isOpen ? null : friend.id)}
                >
                  {friend.username}
                </button>
                <span className={`friend-entry__presence friend-entry__presence--${presence}`}>
                  <span className="friend-entry__dot" aria-hidden="true" />
                  {presenceLabel}
                </span>
                <div className="friend-entry__actions">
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
                <div className="friend-entry__detail" id={`games-${friend.id}`}>
                  <div className="friend-entry__detail-head">
                    <button
                      className="button button--small"
                      type="button"
                      onClick={() => onInvite(friend)}
                    >
                      {ru.friends.invite}
                    </button>
                    <span className="friend-entry__detail-label">{ru.friends.friendGames}</span>
                  </div>
                  {games.isLoading && <p className="page-loader">{ru.common.loading}</p>}
                  {games.error && (
                    <p className="alert alert--error" role="alert">
                      {ru.common.unknownError}
                    </p>
                  )}
                  {games.data?.length === 0 && <p className="room-hint">{ru.friends.noGames}</p>}
                  {games.data?.map((game) => (
                    <div className="friend-entry-game" key={game.id}>
                      <span className="friend-entry-game__date tnum">
                        {game.startedAt?.slice(0, 10)}
                      </span>
                      <span>{ru.history[game.result]}</span>
                      <span className="friend-entry-game__meta">{game.category ?? '—'}</span>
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
