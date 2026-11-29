import { useState } from 'react';
import { useNavigate } from 'react-router-dom';

import { useSession } from '@/entities/user';
import {
  useFriendActions,
  useFriendGames,
  useFriends,
  useFriendSearch,
  useInvitationActions,
  useInvitations,
  useRequests,
} from '@/features/friends/model/use-friends';
import { ru } from '@/shared/i18n';

type Tab = 'friends' | 'search' | 'requests' | 'invitations';

const TABS: { key: Tab; label: string }[] = [
  { key: 'friends', label: ru.friends.list },
  { key: 'search', label: ru.friends.search },
  { key: 'requests', label: ru.friends.requests },
  { key: 'invitations', label: ru.friends.invitations },
];

export function FriendsPanel() {
  const [tab, setTab] = useState<Tab>('friends');
  const [query, setQuery] = useState('');
  const [selected, setSelected] = useState<string | null>(null);
  const [invitee, setInvitee] = useState('');
  const [inviteColor, setInviteColor] = useState<'w' | 'b'>('w');
  const [minutes, setMinutes] = useState(5);
  const [increment, setIncrement] = useState(3);
  const navigate = useNavigate();
  const { data: user } = useSession();
  const friends = useFriends();
  const incoming = useRequests('incoming');
  const outgoing = useRequests('outgoing');
  const search = useFriendSearch(query);
  const games = useFriendGames(selected);
  const actions = useFriendActions();
  const incomingInvites = useInvitations('incoming');
  const outgoingInvites = useInvitations('outgoing');
  const inviteActions = useInvitationActions();

  return (
    <div className="friends">
      <div className="actions" role="tablist" aria-label={ru.friends.title}>
        {TABS.map(({ key, label }) => (
          <button
            key={key}
            id={`tab-${key}`}
            className={tab === key ? 'button' : 'button button--ghost'}
            type="button"
            role="tab"
            aria-selected={tab === key}
            aria-controls={`panel-${key}`}
            onClick={() => setTab(key)}
          >
            {label}
          </button>
        ))}
      </div>

      {tab === 'friends' && (
        <div
          className="friend-list"
          id="panel-friends"
          role="tabpanel"
          aria-labelledby="tab-friends"
        >
          {friends.isLoading && <p className="page-loader">{ru.common.loading}</p>}
          {friends.error && (
            <p className="alert alert--error" role="alert">
              {ru.common.unknownError}
            </p>
          )}
          {friends.data?.items.length === 0 && (
            <div className="panel">
              <h3 className="panel__title">{ru.friends.list}</h3>
              <p className="room-hint">
                {ru.friends.empty}. {ru.friends.emptyHint}
              </p>
              <button
                className="button button--ghost button--small"
                type="button"
                onClick={() => setTab('search')}
              >
                {ru.friends.search}
              </button>
            </div>
          )}
          {friends.data?.items.map((friend) => (
            <div className="friend-row" key={friend.id}>
              <span className="friend-row__name">{friend.username}</span>
              <span className={`friend-row__status${friend.online ? ' friend-row__status--on' : ''}`}>
                {friend.inGame ? ru.friends.inGame : friend.online ? ru.friends.online : ru.friends.offline}
              </span>
              <div className="actions">
                <button
                  className="button button--ghost button--small"
                  type="button"
                  onClick={() => setSelected(friend.id)}
                >
                  {ru.friends.games}
                </button>
                <button
                  className="button button--ghost button--small"
                  type="button"
                  onClick={() => actions.block.mutate(friend.id)}
                >
                  {ru.friends.block}
                </button>
                <button
                  className="button button--ghost button--small"
                  type="button"
                  onClick={() => actions.remove.mutate(friend.id)}
                >
                  {ru.friends.remove}
                </button>
              </div>
            </div>
          ))}
          {selected && (
            <div className="panel">
              <h3 className="panel__title">{ru.friends.friendGames}</h3>
              {games.isLoading && <p className="page-loader">{ru.common.loading}</p>}
              {games.error && (
                <p className="alert alert--error" role="alert">
                  {ru.common.unknownError}
                </p>
              )}
              {games.data?.length === 0 && <p className="room-hint">{ru.friends.empty}</p>}
              {games.data?.map((game) => (
                <div key={game.id} className="history-item">
                  <span className="history-item__date">{game.startedAt?.slice(0, 10)}</span>
                  <span className="history-item__result">{ru.history[game.result]}</span>
                  <span className="history-item__meta">{game.category ?? '—'}</span>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {tab === 'search' && (
        <div className="panel" id="panel-search" role="tabpanel" aria-labelledby="tab-search">
          <label className="field">
            <span className="field__label">{ru.friends.search}</span>
            <input
              className="field__input"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
            />
          </label>
          {query.length >= 2 && search.isLoading && (
            <p className="page-loader">{ru.common.loading}</p>
          )}
          {query.length >= 2 && search.error && (
            <p className="alert alert--error" role="alert">
              {ru.common.unknownError}
            </p>
          )}
          {search.data?.items.map((item) => (
            <div className="friend-row" key={item.id}>
              <span className="friend-row__name">{item.username}</span>
              <span className="friend-row__status">
                {item.online ? ru.friends.online : ru.friends.offline}
              </span>
              <button
                className="button button--small"
                type="button"
                disabled={item.id === user?.id}
                onClick={() => actions.send.mutate(item.id)}
              >
                {ru.friends.add}
              </button>
            </div>
          ))}
          {(query.length < 2 || search.data?.items.length === 0) && (
            <div>
              <p className="room-hint">{ru.friends.emptyHint}</p>
              <button
                className="button button--ghost button--small"
                type="button"
                onClick={() => {
                  setQuery('');
                  setTab('friends');
                }}
              >
                {ru.friends.list}
              </button>
            </div>
          )}
        </div>
      )}

      {tab === 'requests' && (
        <div className="panel" id="panel-requests" role="tabpanel" aria-labelledby="tab-requests">
          {(incoming.isLoading || outgoing.isLoading) && (
            <p className="page-loader">{ru.common.loading}</p>
          )}
          {(incoming.error || outgoing.error) && (
            <p className="alert alert--error" role="alert">
              {ru.common.unknownError}
            </p>
          )}
          <h3 className="panel__title">{ru.friends.incoming}</h3>
          {incoming.data?.map((request) => (
            <div className="friend-row" key={request.id}>
              <span className="friend-row__name">
                {request.requesterName ?? request.requesterId}
              </span>
              <div className="actions">
                <button
                  className="button button--small"
                  type="button"
                  onClick={() => actions.answer.mutate({ id: request.id, action: 'accept' })}
                >
                  {ru.friends.accept}
                </button>
                <button
                  className="button button--ghost button--small"
                  type="button"
                  onClick={() => actions.answer.mutate({ id: request.id, action: 'decline' })}
                >
                  {ru.friends.decline}
                </button>
              </div>
            </div>
          ))}
          <h3 className="panel__title">{ru.friends.outgoing}</h3>
          {outgoing.data?.map((request) => (
            <div className="friend-row" key={request.id}>
              <span className="friend-row__name">
                {request.addresseeName ?? request.addresseeId}
              </span>
              <button
                className="button button--ghost button--small"
                type="button"
                onClick={() => actions.answer.mutate({ id: request.id, action: 'cancel' })}
              >
                {ru.friends.cancel}
              </button>
            </div>
          ))}
          {incoming.data?.length === 0 && outgoing.data?.length === 0 && (
            <div>
              <p className="room-hint">{ru.friends.emptyRequests}</p>
              <button
                className="button button--ghost button--small"
                type="button"
                onClick={() => setTab('invitations')}
              >
                {ru.friends.invitations}
              </button>
            </div>
          )}
        </div>
      )}

      {tab === 'invitations' && (
        <div
          className="panel"
          id="panel-invitations"
          role="tabpanel"
          aria-labelledby="tab-invitations"
        >
          <h3 className="panel__title">{ru.friends.inviteTitle}</h3>
          <div className="invite-form">
            <label className="field">
              <span className="field__label">{ru.friends.list}</span>
              <select
                className="field__input"
                value={invitee}
                onChange={(event) => setInvitee(event.target.value)}
              >
                <option value="">—</option>
                {friends.data?.items.map((friend) => (
                  <option key={friend.id} value={friend.id}>
                    {friend.username}
                  </option>
                ))}
              </select>
            </label>
            <label className="field">
              <span className="field__label">{ru.room.color}</span>
              <select
                className="field__input"
                value={inviteColor}
                onChange={(event) => setInviteColor(event.target.value as 'w' | 'b')}
              >
                <option value="w">{ru.room.white}</option>
                <option value="b">{ru.room.black}</option>
              </select>
            </label>
            <label className="field">
              <span className="field__label">{ru.room.minutes}</span>
              <input
                className="field__input"
                type="number"
                min={1}
                max={180}
                value={minutes}
                onChange={(event) => setMinutes(Number(event.target.value))}
              />
            </label>
            <label className="field">
              <span className="field__label">{ru.room.increment}</span>
              <input
                className="field__input"
                type="number"
                min={0}
                max={60}
                value={increment}
                onChange={(event) => setIncrement(Number(event.target.value))}
              />
            </label>
            <button
              className="button"
              type="button"
              disabled={!invitee || inviteActions.send.isPending}
              onClick={() =>
                inviteActions.send.mutate({
                  userId: invitee,
                  color: inviteColor,
                  timeControl: { minutes, incrementSeconds: increment },
                })
              }
            >
              {ru.friends.invite}
            </button>
          </div>
          {inviteActions.send.isSuccess && (
            <p className="alert alert--success">{ru.friends.inviteSent}</p>
          )}
          {inviteActions.send.error && (
            <p className="alert alert--error" role="alert">
              {ru.common.unknownError}
            </p>
          )}

          {(incomingInvites.isLoading || outgoingInvites.isLoading) && (
            <p className="page-loader">{ru.common.loading}</p>
          )}
          {(incomingInvites.error || outgoingInvites.error) && (
            <p className="alert alert--error" role="alert">
              {ru.common.unknownError}
            </p>
          )}
          <h3 className="panel__title">{ru.friends.incoming}</h3>
          {incomingInvites.data?.map((invite) => (
            <div className="friend-row" key={invite.id}>
              <span className="friend-row__name">
                {invite.inviterName ?? invite.inviterId}
              </span>
              <span
                className="friend-row__status"
                style={{ fontVariantNumeric: 'tabular-nums' }}
              >
                {ru.room.minutes}: {invite.timeControlMinutes ?? '—'} · {ru.room.increment}:{' '}
                {invite.timeControlIncrementSeconds ?? '—'}
              </span>
              <div className="actions">
                <button
                  className="button button--small"
                  type="button"
                  onClick={() =>
                    inviteActions.answer.mutate(
                      { id: invite.id, action: 'accept' },
                      {
                        onSuccess: (accepted) => {
                          if (accepted.roomId) navigate(`/room/${accepted.roomId}`);
                        },
                      },
                    )
                  }
                >
                  {ru.friends.acceptInvite}
                </button>
                <button
                  className="button button--ghost button--small"
                  type="button"
                  onClick={() =>
                    inviteActions.answer.mutate({ id: invite.id, action: 'decline' })
                  }
                >
                  {ru.friends.declineInvite}
                </button>
              </div>
            </div>
          ))}

          <h3 className="panel__title">{ru.friends.outgoing}</h3>
          {outgoingInvites.data?.map((invite) => (
            <div className="friend-row" key={invite.id}>
              <span className="friend-row__name">
                {invite.inviteeName ?? invite.inviteeId}
              </span>
              <span
                className="friend-row__status"
                style={{ fontVariantNumeric: 'tabular-nums' }}
              >
                {ru.room.minutes}: {invite.timeControlMinutes ?? '—'} · {ru.room.increment}:{' '}
                {invite.timeControlIncrementSeconds ?? '—'} ·{' '}
                {invite.expiresAt.slice(0, 16).replace('T', ' ')}
              </span>
              <button
                className="button button--ghost button--small"
                type="button"
                onClick={() =>
                  inviteActions.answer.mutate({ id: invite.id, action: 'cancel' })
                }
              >
                {ru.friends.cancelInvite}
              </button>
            </div>
          ))}
          {incomingInvites.data?.length === 0 && outgoingInvites.data?.length === 0 && (
            <div>
              <p className="room-hint">{ru.friends.emptyInvitations}</p>
              <button
                className="button button--ghost button--small"
                type="button"
                onClick={() => setTab('friends')}
              >
                {ru.friends.list}
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
