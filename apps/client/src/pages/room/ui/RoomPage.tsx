import { CreateRoomForm } from '@/features/create-room';
import { RoomInvitations } from '@/features/friends';
import { JoinRoomForm } from '@/features/join-room';
import { ru } from '@/shared/i18n';

import styles from './RoomPage.module.css';

export function RoomPage() {
  return (
    <div className={`page page--wide ${styles.page}`}>
      <header className={styles.heading}>
        <h1 className="page-title">{ru.room.hubTitle}</h1>
        <p className={styles.subtitle}>{ru.room.hubSubtitle}</p>
      </header>

      <div className={styles.grid}>
        <section className={styles.card} aria-labelledby="room-create-title">
          <h2 id="room-create-title" className="panel__title">
            {ru.room.create}
          </h2>
          <CreateRoomForm />
        </section>

        <div className={styles.side}>
          <section className={styles.card} aria-labelledby="room-join-title">
            <h2 id="room-join-title" className="panel__title">
              {ru.room.joinByCode}
            </h2>
            <JoinRoomForm />
          </section>

          <section className={styles.card} aria-labelledby="room-invitations-title">
            <RoomInvitations />
          </section>
        </div>
      </div>
    </div>
  );
}
