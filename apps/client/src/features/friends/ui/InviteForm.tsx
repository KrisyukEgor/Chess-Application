import type { FriendSummaryDto } from '@chess/shared';
import { useState } from 'react';

import { useInvitationActions } from '@/features/friends/model/use-friends';
import { ru } from '@/shared/i18n';

import styles from './FriendsPanel.module.css';

type Props = {
  target: { id: string; username: string };
  friends: FriendSummaryDto[];
  onClose: () => void;
};

export function InviteForm({ target, friends, onClose }: Props) {
  const [invitee, setInvitee] = useState(target.id);
  const [color, setColor] = useState<'w' | 'b'>('w');
  const [minutes, setMinutes] = useState(5);
  const [increment, setIncrement] = useState(3);
  const send = useInvitationActions().send;

  return (
    <section className={['panel', styles.clubInvite].filter(Boolean).join(" ")} aria-label={ru.friends.inviteTitle}>
      <div className={styles.clubInviteHead}>
        <h2 className="panel__title">{ru.friends.inviteTitle}</h2>
        <button className="button button--ghost button--small" type="button" onClick={onClose}>
          {ru.common.dismiss}
        </button>
      </div>
      <form
        className={styles.inviteForm}
        onSubmit={(event) => {
          event.preventDefault();
          if (!invitee) return;
          send.mutate({
            userId: invitee,
            color,
            timeControl: { minutes, incrementSeconds: increment },
          });
        }}
      >
        <label className="field">
          <span className="field__label">{ru.friends.clubList}</span>
          <select
            className="field__input"
            value={invitee}
            onChange={(event) => setInvitee(event.target.value)}
          >
            <option value="">—</option>
            {!friends.some((friend) => friend.id === target.id) && (
              <option value={target.id}>{target.username}</option>
            )}
            {friends.map((friend) => (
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
            value={color}
            onChange={(event) => setColor(event.target.value as 'w' | 'b')}
          >
            <option value="w">{ru.room.white}</option>
            <option value="b">{ru.room.black}</option>
          </select>
        </label>
        <label className="field">
          <span className="field__label">{ru.room.minutes}</span>
          <input
            className="field__input tnum"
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
            className="field__input tnum"
            type="number"
            min={0}
            max={60}
            value={increment}
            onChange={(event) => setIncrement(Number(event.target.value))}
          />
        </label>
        <button className="button" type="submit" disabled={!invitee || send.isPending}>
          {ru.friends.invite}
        </button>
      </form>
      {send.isSuccess && <p className="alert alert--success">{ru.friends.inviteSent}</p>}
      {send.error && (
        <p className="alert alert--error" role="alert">
          {ru.common.unknownError}
        </p>
      )}
    </section>
  );
}
