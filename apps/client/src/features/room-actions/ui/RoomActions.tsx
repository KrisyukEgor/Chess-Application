import type { RoomDto } from '@chess/shared';

import { useRoomActions } from '@/features/room-actions/model/use-room-actions';
import { ApiError } from '@/shared/api';
import { ru } from '@/shared/i18n';

interface RoomActionsProps {
  room: RoomDto;
  userId?: string;
  finished: boolean;
}

function errorText(error: unknown): string {
  return error instanceof ApiError ? error.message : ru.common.unknownError;
}

export function RoomActions({ room, userId, finished }: RoomActionsProps) {
  const actions = useRoomActions(room.id);
  const isWhite = userId === room.whitePlayerId;
  const isBlack = userId === room.blackPlayerId;
  const seated = Boolean(isWhite || isBlack);
  const observing = Boolean(userId && room.observers.includes(userId));
  const error =
    actions.join.error ??
    actions.leave.error ??
    actions.cancel.error ??
    actions.rematch.error ??
    actions.accept.error;

  return (
    <div className="room-actions">
      {room.status === 'waiting' && !seated && !observing && (
        <div className="actions">
          {!room.whitePlayerId && (
            <button
              className="button"
              type="button"
              onClick={() => actions.join.mutate('white')}
            >
              {ru.room.joinAsWhite}
            </button>
          )}
          {!room.blackPlayerId && (
            <button
              className="button button--ghost"
              type="button"
              onClick={() => actions.join.mutate('black')}
            >
              {ru.room.joinAsBlack}
            </button>
          )}
          {room.allowObservers && (
            <button
              className="button button--ghost"
              type="button"
              onClick={() => actions.join.mutate('observer')}
            >
              {ru.room.joinAsObserver}
            </button>
          )}
        </div>
      )}

      {finished && !seated && (
        <p className="room-hint">{ru.room.waitingHint}</p>
      )}

      {finished && seated && (
        <div className="actions">
          <button
            className="button button--ghost"
            type="button"
            disabled={actions.rematch.isPending}
            onClick={() => actions.rematch.mutate()}
          >
            {ru.room.rematchRequest}
          </button>
          <button
            className="button button--ghost"
            type="button"
            disabled={actions.accept.isPending}
            onClick={() => actions.accept.mutate()}
          >
            {ru.room.rematchAccept}
          </button>
        </div>
      )}

      {(seated || observing) && room.status !== 'closed' && !finished && (
        <div className="actions">
          <button
            className="button button--ghost"
            type="button"
            disabled={actions.leave.isPending}
            onClick={() => actions.leave.mutate()}
          >
            {ru.room.leave}
          </button>
          {room.creatorId === userId && room.status === 'waiting' && (
            <button
              className="button button--ghost"
              type="button"
              disabled={actions.cancel.isPending}
              onClick={() => actions.cancel.mutate()}
            >
              {ru.room.cancel}
            </button>
          )}
        </div>
      )}

      {error && (
        <p className="alert alert--error" role="alert">
          {errorText(error)}
        </p>
      )}
    </div>
  );
}
