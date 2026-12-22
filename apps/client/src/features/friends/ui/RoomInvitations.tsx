import { useNavigate } from 'react-router-dom';

import {
  useInvitationActions,
  useInvitations,
} from '@/features/friends/model/use-friends';
import { ApiError } from '@/shared/api';
import { ru } from '@/shared/i18n';
import { ROUTES } from '@/shared/lib';

import styles from './RoomInvitations.module.css';

export function RoomInvitations() {
  const navigate = useNavigate();
  const invitations = useInvitations('incoming');
  const actions = useInvitationActions();
  const items = invitations.data ?? [];

  return (
    <div className={styles.root}>
      <div className={styles.head}>
        <h2 id="room-invitations-title" className="panel__title">
          {ru.room.invitationsTitle}
        </h2>
        {items.length > 0 && (
          <span className={`${styles.count} tnum`}>{items.length}</span>
        )}
      </div>

      {invitations.isLoading && (
        <p className={styles.state} role="status">
          {ru.room.invitationsLoading}
        </p>
      )}

      {invitations.isError && (
        <div className={styles.errorState} role="alert">
          <p>{ru.common.unknownError}</p>
          <button
            className={styles.secondary}
            type="button"
            onClick={() => void invitations.refetch()}
          >
            {ru.common.retry}
          </button>
        </div>
      )}

      {!invitations.isLoading && !invitations.isError && items.length === 0 && (
        <p className={styles.state}>{ru.room.invitationsEmpty}</p>
      )}

      {items.length > 0 && (
        <ul className={styles.list}>
          {items.map((invitation) => {
            const pending =
              actions.answer.isPending && actions.answer.variables?.id === invitation.id;
            const timeControl =
              invitation.timeControlMinutes != null
                ? `${invitation.timeControlMinutes} + ${invitation.timeControlIncrementSeconds ?? 0}`
                : '—';
            const inviteeColor =
              invitation.color === 'b' ? ru.room.youPlayWhite : ru.room.youPlayBlack;

            return (
              <li
                key={invitation.id}
                className={styles.item}
                aria-busy={pending || undefined}
              >
                <div className={styles.invitationHead}>
                  <p className={styles.invitationText}>
                    <strong>{invitation.inviterName ?? invitation.inviterId}</strong>{' '}
                    {ru.room.invitationText}
                  </p>
                  <p className={`${styles.meta} tnum`}>
                    <span>{timeControl}</span>
                    <span aria-hidden="true">·</span>
                    <span>{inviteeColor}</span>
                  </p>
                </div>
                <div className={styles.actions}>
                  <button
                    className={styles.primary}
                    type="button"
                    disabled={actions.answer.isPending}
                    onClick={() =>
                      actions.answer.mutate(
                        { id: invitation.id, action: 'accept' },
                        {
                          onSuccess: (accepted) => {
                            if (accepted.roomId) navigate(ROUTES.roomDetail(accepted.roomId));
                          },
                        },
                      )
                    }
                  >
                    {ru.room.invitationAccept}
                  </button>
                  <button
                    className={styles.secondary}
                    type="button"
                    disabled={actions.answer.isPending}
                    onClick={() =>
                      actions.answer.mutate({ id: invitation.id, action: 'decline' })
                    }
                  >
                    {ru.room.invitationDecline}
                  </button>
                </div>
              </li>
            );
          })}
        </ul>
      )}

      {actions.answer.error && (
        <p className="alert alert--error" role="alert">
          {actions.answer.error instanceof ApiError
            ? actions.answer.error.message
            : ru.common.unknownError}
        </p>
      )}
    </div>
  );
}
