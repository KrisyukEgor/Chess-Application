import { Controller, useForm } from 'react-hook-form';

import { useJoinRoom } from '@/features/join-room/model/use-join-room';
import { parseJoinInput } from '@/features/join-room/model/parse-room-input';
import { ApiError } from '@/shared/api';
import { ru } from '@/shared/i18n';

import styles from './JoinRoomForm.module.css';

type FormValues = { code: string };

export function JoinRoomForm() {
  const { control, handleSubmit } = useForm<FormValues>({ defaultValues: { code: '' } });
  const mutation = useJoinRoom();

  const submit = handleSubmit(({ code }) => {
    const target = parseJoinInput(code);
    if (target) mutation.mutate(target);
  });

  return (
    <form className={styles.form} onSubmit={submit} noValidate>
      <p className={styles.hint}>{ru.room.joinHint}</p>

      <Controller
        name="code"
        control={control}
        rules={{
          validate: (value) => Boolean(parseJoinInput(value)) || ru.room.codeInvalid,
        }}
        render={({ field, fieldState }) => {
          const errorId = 'join-room-code-error';
          return (
            <div className={styles.field}>
              <label className={styles.label} htmlFor="join-room-code">
                {ru.room.codeOrLink}
              </label>
              <input
                {...field}
                id="join-room-code"
                className={`${styles.input}${fieldState.error ? ` ${styles.inputInvalid}` : ''}`}
                type="text"
                inputMode="text"
                autoComplete="off"
                autoCapitalize="characters"
                spellCheck={false}
                maxLength={512}
                placeholder={ru.room.codePlaceholder}
                aria-invalid={fieldState.error ? true : undefined}
                aria-describedby={fieldState.error ? errorId : undefined}
                onChange={(event) => {
                  const raw = event.target.value;
                  field.onChange(/[/:]/.test(raw) ? raw : raw.toUpperCase());
                }}
              />
              {fieldState.error && (
                <span id={errorId} className={styles.error} role="alert">
                  {fieldState.error.message}
                </span>
              )}
            </div>
          );
        }}
      />

      {mutation.error && (
        <p className="alert alert--error" role="alert">
          {mutation.error instanceof ApiError ? mutation.error.message : ru.common.unknownError}
        </p>
      )}

      <button className={styles.submit} type="submit" disabled={mutation.isPending}>
        {mutation.isPending ? ru.room.joining : ru.room.joinByCode}
      </button>
    </form>
  );
}
