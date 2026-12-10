import { useState } from 'react';

import {
  useFriends,
  useInvitations,
  useRequests,
} from '@/features/friends/model/use-friends';
import { ru } from '@/shared/i18n';

import { type DoorEntry, FriendRequestsList } from './FriendRequestsList';
import { FriendSearch } from './FriendSearch';
import { FriendsList } from './FriendsList';
import styles from './FriendsPanel.module.css';
import { InviteForm } from './InviteForm';

type Section = 'door' | 'club' | 'awaiting' | 'closed';
type InviteTarget = { id: string; username: string };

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
    <div className={`friends ${styles.clubBook}`}>
      {!isEmpty && (
        <nav className={styles.clubToc} aria-label={ru.friends.bookTitle}>
          {sections.map((item) => (
            <button
              key={item.key}
              className={styles.clubTocItem}
              type="button"
              aria-current={section === item.key ? 'location' : undefined}
              aria-controls={`club-${item.key}`}
              onClick={() => setSection(item.key)}
            >
              <span>{item.label}</span>
              <span className={`${styles.clubTocCount} tnum`}>{item.count ?? '—'}</span>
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
        <div className={styles.clubEmpty}>
          <h2 className={styles.clubEmptyTitle}>{ru.friends.emptyBookTitle}</h2>
          <p className={styles.clubEmptyText}>{ru.friends.emptyBookHint}</p>
          <button className="button" type="button" onClick={() => setSearchOpen(true)}>
            {ru.friends.findPlayer}
          </button>
        </div>
      ) : (
        <>
          {section === 'door' && <FriendRequestsList variant="door" entries={doorEntries} />}
          {section === 'club' && (
            <FriendsList
              friends={friends.data?.items ?? []}
              onInvite={setInviteTarget}
              onFind={() => setSearchOpen(true)}
            />
          )}
          {section === 'awaiting' && (
            <FriendRequestsList
              variant="awaiting"
              requests={outgoing.data ?? []}
              invitations={outgoingInvites.data ?? []}
            />
          )}
          {section === 'closed' && (
            <section className={styles.clubSection} id="club-closed" aria-label={ru.friends.closedList}>
              <h2 className="panel__title">{ru.friends.closedList}</h2>
              <p className="room-hint">{ru.friends.closedHint}</p>
            </section>
          )}
        </>
      )}

      {searchOpen && (
        <FriendSearch onClose={() => setSearchOpen(false)} onInvite={setInviteTarget} />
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
