import type { CreateRoomDto } from '@chess/shared';
import { useForm } from 'react-hook-form';

import { useCreateRoom } from '@/features/create-room/model/use-create-room';
import { ApiError } from '@/shared/api';
import { ru } from '@/shared/i18n';

type FormValues = {
  creatorColor: 'w' | 'b';
  minutes: number;
  incrementSeconds: number;
  rated: boolean;
  allowObservers: boolean;
};

export function CreateRoomForm() {
  const { register, handleSubmit } = useForm<FormValues>({
    defaultValues: {
      creatorColor: 'w',
      minutes: 5,
      incrementSeconds: 3,
      rated: false,
      allowObservers: true,
    },
  });
  const mutation = useCreateRoom();

  const submit = handleSubmit((values: FormValues) => {
    const dto: CreateRoomDto = {
      creatorColor: values.creatorColor,
      rated: values.rated,
      allowObservers: values.allowObservers,
      timeControl: {
        minutes: Number(values.minutes),
        incrementSeconds: Number(values.incrementSeconds),
      },
    };
    mutation.mutate(dto);
  });

  return (
    <form className="form" onSubmit={submit}>
      <label className="field">
        <span className="field__label">{ru.room.color}</span>
        <select className="field__input" {...register('creatorColor')}>
          <option value="w">{ru.room.white}</option>
          <option value="b">{ru.room.black}</option>
        </select>
      </label>
      <div className="field-row">
        <label className="field">
          <span className="field__label">{ru.room.minutes}</span>
          <input
            className="field__input"
            type="number"
            min={1}
            max={180}
            {...register('minutes', { valueAsNumber: true })}
          />
        </label>
        <label className="field">
          <span className="field__label">{ru.room.increment}</span>
          <input
            className="field__input"
            type="number"
            min={0}
            max={60}
            {...register('incrementSeconds', { valueAsNumber: true })}
          />
        </label>
      </div>
      <label className="checkbox">
        <input type="checkbox" {...register('rated')} />
        {ru.room.rated}
      </label>
      <label className="checkbox">
        <input type="checkbox" {...register('allowObservers')} />
        {ru.room.observers}
      </label>
      {mutation.error && (
        <p className="alert alert--error" role="alert">
          {mutation.error instanceof ApiError
            ? mutation.error.message
            : ru.common.unknownError}
        </p>
      )}
      <button className="button" type="submit" disabled={mutation.isPending}>
        {ru.room.create}
      </button>
    </form>
  );
}
