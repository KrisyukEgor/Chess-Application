import type { FriendInvitationDto, FriendRequestDto } from '@chess/shared';
import { useNavigate } from 'react-router-dom';

import { useFriendActions, useInvitationActions } from '@/features/friends/model/use-friends';
import { ru } from '@/shared/i18n';

import styles from './FriendsPanel.module.css';

export type DoorEntry =
  | { kind: 'request'; due: string; request: FriendRequestDto }
  | { kind: 'invitation'; due: string; invitation: FriendInvitationDto };

type Props =
  | { variant: 'door'; entries: DoorEntry[] }
  | { variant: 'awaiting'; requests: FriendRequestDto[]; invitations: FriendInvitationDto[] };

export function FriendRequestsList(props: Props) {
  if (props.variant === 'door') return <IncomingList entries={props.entries} />;
  return <OutgoingList requests={props.requests} invitations={props.invitations} />;
}

function IncomingList({ entries }: { entries: DoorEntry[] }) {
  const navigate = useNavigate();
  const requestActions = useFriendActions();
  const inviteActions = useInvitationActions();
  const busy = requestActions.answer.isPending || inviteActions.answer.isPending;
  const error = requestActions.answer.error ?? inviteActions.answer.error;

  return (
    <section className={styles.clubSection} id="club-door" aria-label={ru.friends.atDoor}>
      <h2 className="panel__title">{ru.friends.atDoor}</h2>
      {error && (
        <p className="alert alert--error" role="alert">
          {ru.common.unknownError}
        </p>
      )}
      {entries.length === 0 && <p className="room-hint">{ru.friends.emptyRequests}</p>}
      <div className={styles.clubNotes}>
        {entries.map((entry) =>
          entry.kind === 'request' ? (
            <article className={['notice', 'notice--held', styles.clubNote].filter(Boolean).join(" ")} key={`request-${entry.request.id}`}>
              <div className={styles.clubNoteHead}>
                <span className={styles.clubNoteName}>
                  {entry.request.requesterName ?? entry.request.requesterId}
                </span>
                <span className={styles.clubNoteKind}>{ru.friends.requestLabel}</span>
                <span className={[styles.clubNoteWhen, 'tnum'].filter(Boolean).join(" ")}>{entry.request.createdAt.slice(0, 10)}</span>
              </div>
              <div className={styles.clubNoteActions}>
                <button
                  className="button button--small"
                  type="button"
                  disabled={busy}
                  onClick={() =>
                    requestActions.answer.mutate({ id: entry.request.id, action: 'accept' })
                  }
                >
                  {ru.friends.accept}
                </button>
                <button
                  className="button button--ghost button--small"
                  type="button"
                  disabled={busy}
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
              className={['notice', 'notice--held', styles.clubNote].filter(Boolean).join(" ")}
              key={`invitation-${entry.invitation.id}`}
            >
              <div className={styles.clubNoteHead}>
                <span className={styles.clubNoteName}>
                  {entry.invitation.inviterName ?? entry.invitation.inviterId}
                </span>
                <span className={styles.clubNoteKind}>{ru.friends.invitationLabel}</span>
                <span className={[styles.clubNoteWhen, 'tnum'].filter(Boolean).join(" ")}>
                  {ru.room.minutes} {entry.invitation.timeControlMinutes ?? '—'} · {ru.room.increment}{' '}
                  {entry.invitation.timeControlIncrementSeconds ?? '—'}
                </span>
              </div>
              <div className={styles.clubNoteActions}>
                <button
                  className="button button--small"
                  type="button"
                  disabled={busy}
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
                  disabled={busy}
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

function OutgoingList({
  requests,
  invitations,
}: {
  requests: FriendRequestDto[];
  invitations: FriendInvitationDto[];
}) {
  const requestActions = useFriendActions();
  const inviteActions = useInvitationActions();
  const busy = requestActions.answer.isPending || inviteActions.answer.isPending;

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
    <section className={styles.clubSection} id="club-awaiting" aria-label={ru.friends.awaiting}>
      <h2 className="panel__title">{ru.friends.awaiting}</h2>
      {rows.length === 0 && <p className="room-hint">{ru.friends.emptyRequests}</p>}
      <div className={styles.clubRegister}>
        {rows.map((row) => (
          <div className={[styles.friendEntry, styles.friendEntryPlain].filter(Boolean).join(" ")} key={row.id}>
            <div className={styles.friendEntryRow}>
              <span className={styles.friendEntryNameText}>{row.name}</span>
              <span className={styles.friendEntryKind}>{row.kind}</span>
              <span className={[styles.friendEntryWhen, 'tnum'].filter(Boolean).join(" ")}>{row.when}</span>
              <div className={styles.friendEntryActions}>
                <button className="button button--ghost button--small" type="button" disabled={busy} onClick={row.cancel}>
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
