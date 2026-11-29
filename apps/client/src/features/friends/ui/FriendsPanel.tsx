import type { FriendInvitationDto, FriendRequestDto } from '@chess/shared';
import { useState } from 'react';
import { useNavigate } from 'react-router-dom';

import {
  useFriendActions,
  useFriends,
  useInvitationActions,
  useInvitations,
  useRequests,
} from '@/features/friends/model/use-friends';
import { ru } from '@/shared/i18n';

import { ClubList } from './ClubList';
import { InviteForm } from './InviteForm';
import { SearchPanel } from './SearchPanel';

type Section = 'door' | 'club' | 'awaiting' | 'closed';
type InviteTarget = { id: string; username: string };

type DoorEntry =
  | { kind: 'request'; due: string; request: FriendRequestDto }
  | { kind: 'invitation'; due: string; invitation: FriendInvitationDto };

export function FriendsPanel() {
  const [section, setSection] = useState<Section>('door');
  const [inviteTarget, setInviteTarget] = useState<InviteTarget | null>(null);
  const [searchOpen, setSearchOpen] = useState(false);

  const friends = useFriends();
  const incoming = useRequests('incoming');
  const outgoing = useRequests('outgoing');
  const incomingInvites = useInvitations('incoming');
  const outgoingInvites = useInvitations('outgoing');

  const doorCount = (incoming.data?.length ?? 0) + (incomingInvites.data?.length ?? 0);
  const clubCount = friends.data?.items.length ?? 0;
  const awaitingCount = (outgoing.data?.length ?? 0) + (outgoingInvites.data?.length ?? 0);
  const loaded = Boolean(
    friends.data && incoming.data && outgoing.data && incomingInvites.data && outgoingInvites.data,
  );
  const isEmpty = loaded && !doorCount && !clubCount && !awaitingCount;
  const loading =
    friends.isLoading ||
    incoming.isLoading ||
    outgoing.isLoading ||
    incomingInvites.isLoading ||
    outgoingInvites.isLoading;
  const error =
    friends.error || incoming.error || outgoing.error || incomingInvites.error || outgoingInvites.error;

  // The longer a note waits, the higher it sits in the queue.
  const doorEntries: DoorEntry[] = [
    ...(incoming.data ?? []).map((request): DoorEntry => ({
      kind: 'request',
      due: request.createdAt,
      request,
    })),
    ...(incomingInvites.data ?? []).map((invitation): DoorEntry => ({
      kind: 'invitation',
      due: invitation.expiresAt ?? invitation.createdAt,
      invitation,
    })),
  ].sort((a, b) => a.due.localeCompare(b.due));

  const sections: { key: Section; label: string; count: number | null }[] = [
    { key: 'door', label: ru.friends.atDoor, count: doorCount },
    { key: 'club', label: ru.friends.clubList, count: clubCount },
    { key: 'awaiting', label: ru.friends.awaiting, count: awaitingCount },
    { key: 'closed', label: ru.friends.closedList, count: null },
  ];

  return (
    <div className="friends club-book">
      {!isEmpty && (
        <nav className="club-toc" aria-label={ru.friends.bookTitle}>
          {sections.map((item) => (
            <button
              key={item.key}
              className="club-toc__item"
              type="button"
              aria-current={section === item.key ? 'location' : undefined}
              aria-controls={`club-${item.key}`}
              onClick={() => setSection(item.key)}
            >
              <span>{item.label}</span>
              <span className="club-toc__count tnum">{item.count ?? '—'}</span>
            </button>
          ))}
        </nav>
      )}

      {loading && <p className="page-loader">{ru.common.loading}</p>}
      {error && (
        <p className="alert alert--error" role="alert">
          {ru.common.unknownError}
        </p>
      )}

      {isEmpty ? (
        <div className="club-empty">
          <h2 className="club-empty__title">{ru.friends.emptyBookTitle}</h2>
          <p className="club-empty__text">{ru.friends.emptyBookHint}</p>
          <button className="button" type="button" onClick={() => setSearchOpen(true)}>
            {ru.friends.findPlayer}
          </button>
        </div>
      ) : (
        <>
          {section === 'door' && <DoorSection entries={doorEntries} />}
          {section === 'club' && (
            <ClubList
              friends={friends.data?.items ?? []}
              onInvite={setInviteTarget}
              onFind={() => setSearchOpen(true)}
            />
          )}
          {section === 'awaiting' && (
            <AwaitingSection
              requests={outgoing.data ?? []}
              invitations={outgoingInvites.data ?? []}
            />
          )}
          {section === 'closed' && (
            <section className="club-section" id="club-closed" aria-label={ru.friends.closedList}>
              <h2 className="panel__title">{ru.friends.closedList}</h2>
              <p className="room-hint">{ru.friends.closedHint}</p>
            </section>
          )}
        </>
      )}

      {searchOpen && (
        <SearchPanel onClose={() => setSearchOpen(false)} onInvite={setInviteTarget} />
      )}
      {inviteTarget && (
        <InviteForm
          key={inviteTarget.id}
          target={inviteTarget}
          friends={friends.data?.items ?? []}
          onClose={() => setInviteTarget(null)}
        />
      )}
    </div>
  );
}

function DoorSection({ entries }: { entries: DoorEntry[] }) {
  const navigate = useNavigate();
  const requestActions = useFriendActions();
  const inviteActions = useInvitationActions();

  return (
    <section className="club-section" id="club-door" aria-label={ru.friends.atDoor}>
      <h2 className="panel__title">{ru.friends.atDoor}</h2>
      {entries.length === 0 && <p className="room-hint">{ru.friends.emptyRequests}</p>}
      <div className="club-notes">
        {entries.map((entry) =>
          entry.kind === 'request' ? (
            <article className="notice notice--held club-note" key={`request-${entry.request.id}`}>
              <div className="club-note__head">
                <span className="club-note__name">
                  {entry.request.requesterName ?? entry.request.requesterId}
                </span>
                <span className="club-note__kind">{ru.friends.requestLabel}</span>
                <span className="club-note__when tnum">{entry.request.createdAt.slice(0, 10)}</span>
              </div>
              <div className="club-note__actions">
                <button
                  className="button button--small"
                  type="button"
                  onClick={() =>
                    requestActions.answer.mutate({ id: entry.request.id, action: 'accept' })
                  }
                >
                  {ru.friends.accept}
                </button>
                <button
                  className="button button--ghost button--small"
                  type="button"
                  onClick={() =>
                    requestActions.answer.mutate({ id: entry.request.id, action: 'decline' })
                  }
                >
                  {ru.friends.decline}
                </button>
              </div>
            </article>
          ) : (
            <article
              className="notice notice--held club-note"
              key={`invitation-${entry.invitation.id}`}
            >
              <div className="club-note__head">
                <span className="club-note__name">
                  {entry.invitation.inviterName ?? entry.invitation.inviterId}
                </span>
                <span className="club-note__kind">{ru.friends.invitationLabel}</span>
                <span className="club-note__when tnum">
                  {ru.room.minutes} {entry.invitation.timeControlMinutes ?? '—'} · {ru.room.increment}{' '}
                  {entry.invitation.timeControlIncrementSeconds ?? '—'}
                </span>
              </div>
              <div className="club-note__actions">
                <button
                  className="button button--small"
                  type="button"
                  onClick={() =>
                    inviteActions.answer.mutate(
                      { id: entry.invitation.id, action: 'accept' },
                      {
                        onSuccess: (accepted) => {
                          if (accepted.roomId) navigate(`/room/${accepted.roomId}`);
                        },
                      },
                    )
                  }
                >
                  {ru.friends.acceptInviteAndEnter}
                </button>
                <button
                  className="button button--ghost button--small"
                  type="button"
                  onClick={() =>
                    inviteActions.answer.mutate({ id: entry.invitation.id, action: 'decline' })
                  }
                >
                  {ru.friends.decline}
                </button>
              </div>
            </article>
          ),
        )}
      </div>
    </section>
  );
}

function AwaitingSection({
  requests,
  invitations,
}: {
  requests: FriendRequestDto[];
  invitations: FriendInvitationDto[];
}) {
  const requestActions = useFriendActions();
  const inviteActions = useInvitationActions();

  const rows = [
    ...requests.map((request) => ({
      id: `request-${request.id}`,
      name: request.addresseeName ?? request.addresseeId,
      kind: ru.friends.requestLabel,
      when: request.createdAt.slice(0, 10),
      cancelLabel: ru.friends.cancel,
      cancel: () => requestActions.answer.mutate({ id: request.id, action: 'cancel' }),
    })),
    ...invitations.map((invite) => ({
      id: `invitation-${invite.id}`,
      name: invite.inviteeName ?? invite.inviteeId,
      kind: ru.friends.invitationLabel,
      when: `${ru.room.minutes} ${invite.timeControlMinutes ?? '—'} · ${ru.room.increment} ${invite.timeControlIncrementSeconds ?? '—'} · ${invite.expiresAt.slice(0, 16).replace('T', ' ')}`,
      cancelLabel: ru.friends.cancelInvite,
      cancel: () => inviteActions.answer.mutate({ id: invite.id, action: 'cancel' }),
    })),
  ];

  return (
    <section className="club-section" id="club-awaiting" aria-label={ru.friends.awaiting}>
      <h2 className="panel__title">{ru.friends.awaiting}</h2>
      {rows.length === 0 && <p className="room-hint">{ru.friends.emptyRequests}</p>}
      <div className="club-register">
        {rows.map((row) => (
          <div className="friend-entry friend-entry--plain" key={row.id}>
            <div className="friend-entry__row">
              <span className="friend-entry__name-text">{row.name}</span>
              <span className="friend-entry__kind">{row.kind}</span>
              <span className="friend-entry__when tnum">{row.when}</span>
              <div className="friend-entry__actions">
                <button className="button button--ghost button--small" type="button" onClick={row.cancel}>
                  {row.cancelLabel}
                </button>
              </div>
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}
