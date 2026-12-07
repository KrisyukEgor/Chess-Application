import { CreateRoomForm } from '@/features/create-room';
import { JoinRoomForm } from '@/features/join-room';
import { ru } from '@/shared/i18n';

export function RoomPage() {
  return (
    <div className="page page--wide room-hub">
      <div className="hub-heading">
        <h1 className="page-title">{ru.room.hubTitle}</h1>
        <p className="hub-subtitle">{ru.room.hubSubtitle}</p>
      </div>

      <div className="room-hub__grid">
        <section className="room-hub__card">
          <h2 className="panel__title">{ru.room.create}</h2>
          <CreateRoomForm />
        </section>

        <section className="room-hub__card">
          <h2 className="panel__title">{ru.room.joinByCode}</h2>
          <JoinRoomForm />
          <p className="room-hint">{ru.room.waitingHint}</p>
        </section>
      </div>
    </div>
  );
}
