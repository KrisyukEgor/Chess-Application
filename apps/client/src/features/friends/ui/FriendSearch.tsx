import { useState } from 'react';

import { useSession } from '@/entities/user';
import { useFriendActions, useFriendSearch } from '@/features/friends/model/use-friends';
import { ru } from '@/shared/i18n';

type Props = {
  onClose: () => void;
  onInvite: (target: { id: string; username: string }) => void;
};

export function FriendSearch({ onClose, onInvite }: Props) {
  const [query, setQuery] = useState('');
  const { data: user } = useSession();
  const search = useFriendSearch(query);
  const actions = useFriendActions();
  const started = query.length >= 2;

  return (
    <section className="panel club-search" aria-label={ru.friends.search}>
      <div className="club-search__head">
        <h2 className="panel__title">{ru.friends.findPlayer}</h2>
        <button className="button button--ghost button--small" type="button" onClick={onClose}>
          {ru.common.dismiss}
        </button>
      </div>
      <label className="field">
        <span className="field__label">{ru.friends.search}</span>
        <input
          autoFocus
          className="field__input"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
        />
      </label>
      {!started && <p className="room-hint">{ru.friends.searchHint}</p>}
      {started && search.isLoading && <p className="page-loader">{ru.common.loading}</p>}
      {started && search.error && (
        <p className="alert alert--error" role="alert">
          {ru.common.unknownError}
        </p>
      )}
      {started && search.data?.items.length === 0 && <p className="room-hint">{ru.friends.empty}</p>}
      <div className="club-register">
        {search.data?.items.map((item) => (
          <div className="friend-entry friend-entry--plain" key={item.id}>
            <div className="friend-entry__row">
              <span className="friend-entry__name-text">{item.username}</span>
              <span className="friend-entry__presence">
                <span className="friend-entry__dot" aria-hidden="true" />
                {item.online ? ru.friends.online : ru.friends.offline}
              </span>
              <div className="friend-entry__actions">
                <button
                  className="button button--small"
                  type="button"
                  disabled={item.id === user?.id}
                  onClick={() => actions.send.mutate(item.id)}
                >
                  {ru.friends.add}
                </button>
                <button
                  className="button button--ghost button--small"
                  type="button"
                  disabled={item.id === user?.id}
                  onClick={() => onInvite(item)}
                >
                  {ru.friends.invite}
                </button>
              </div>
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}
