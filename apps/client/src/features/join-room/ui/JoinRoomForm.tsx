import { useForm } from 'react-hook-form';

import { useJoinRoom } from '@/features/join-room/model/use-join-room';
import { ApiError } from '@/shared/api';
import { ru } from '@/shared/i18n';

type FormValues = { code: string };

export function JoinRoomForm() {
  const { register, handleSubmit } = useForm<FormValues>({ defaultValues: { code: '' } });
  const mutation = useJoinRoom();

  const submit = handleSubmit(({ code }) => mutation.mutate(code));

  return (
    <form className="form" onSubmit={submit}>
      <label className="field">
        <span className="field__label">{ru.room.code}</span>
        <input
          className="field__input field__input--code"
          type="text"
          autoComplete="off"
          maxLength={8}
          {...register('code', { required: true })}
        />
      </label>
      {mutation.error && (
        <p className="alert alert--error" role="alert">
          {mutation.error instanceof ApiError
            ? mutation.error.message
            : ru.common.unknownError}
        </p>
      )}
      <button className="button button--ghost" type="submit" disabled={mutation.isPending}>
        {ru.room.joinByCode}
      </button>
    </form>
  );
}
