import type { CreateRoomDto } from '@chess/shared';
import { useId, useState } from 'react';
import { useForm } from 'react-hook-form';

import { useCreateRoom } from '@/features/create-room/model/use-create-room';
import { ApiError } from '@/shared/api';
import { ru } from '@/shared/i18n';

import styles from './CreateRoomForm.module.css';

type ColorChoice = 'w' | 'b' | 'random';
type TimePreset = { minutes: number; incrementSeconds: number };

type FormValues = {
  creatorColor: ColorChoice;
  minutes: number;
  incrementSeconds: number;
  allowObservers: boolean;
};

const PRESETS: readonly TimePreset[] = [
  { minutes: 1, incrementSeconds: 0 },
  { minutes: 1, incrementSeconds: 1 },
  { minutes: 2, incrementSeconds: 1 },
  { minutes: 3, incrementSeconds: 0 },
  { minutes: 3, incrementSeconds: 2 },
  { minutes: 5, incrementSeconds: 0 },
  { minutes: 10, incrementSeconds: 0 },
  { minutes: 15, incrementSeconds: 10 },
  { minutes: 30, incrementSeconds: 0 },
];

const DEFAULT_PRESET: TimePreset = { minutes: 5, incrementSeconds: 0 };

function presetKey(preset: TimePreset): string {
  return `${preset.minutes}+${preset.incrementSeconds}`;
}

function ChevronIcon() {
  return (
    <svg className={styles.chevron} viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path
        d="m6 9 6 6 6-6"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function CreateRoomForm() {
  const { register, handleSubmit, setValue, getValues, clearErrors, formState } =
    useForm<FormValues>({
      defaultValues: {
        creatorColor: 'w',
        minutes: DEFAULT_PRESET.minutes,
        incrementSeconds: DEFAULT_PRESET.incrementSeconds,
        allowObservers: true,
      },
    });
  const [mode, setMode] = useState<'preset' | 'custom'>('preset');
  const [selectedPreset, setSelectedPreset] = useState(presetKey(DEFAULT_PRESET));
  const [customSnapshot, setCustomSnapshot] = useState<TimePreset | null>(null);
  const minutesErrorId = useId();
  const incrementErrorId = useId();
  const mutation = useCreateRoom();

  const selectPreset = (preset: TimePreset) => {
    setMode('preset');
    setSelectedPreset(presetKey(preset));
    setValue('minutes', preset.minutes);
    setValue('incrementSeconds', preset.incrementSeconds);
    clearErrors(['minutes', 'incrementSeconds']);
  };

  const toggleCustom = () => {
    if (mode === 'custom') {
      setCustomSnapshot({
        minutes: getValues('minutes'),
        incrementSeconds: getValues('incrementSeconds'),
      });
      const preset =
        PRESETS.find((item) => presetKey(item) === selectedPreset) ?? DEFAULT_PRESET;
      setValue('minutes', preset.minutes);
      setValue('incrementSeconds', preset.incrementSeconds);
      clearErrors(['minutes', 'incrementSeconds']);
      setMode('preset');
      return;
    }

    setMode('custom');
    clearErrors(['minutes', 'incrementSeconds']);
    if (customSnapshot) {
      setValue('minutes', customSnapshot.minutes);
      setValue('incrementSeconds', customSnapshot.incrementSeconds);
    }
  };

  const submit = handleSubmit((values: FormValues) => {
    const creatorColor: 'w' | 'b' =
      values.creatorColor === 'random'
        ? Math.random() < 0.5
          ? 'w'
          : 'b'
        : values.creatorColor;
    const dto: CreateRoomDto = {
      creatorColor,
      allowObservers: values.allowObservers,
      timeControl: {
        minutes: Number(values.minutes),
        incrementSeconds: Number(values.incrementSeconds),
      },
    };
    mutation.mutate(dto);
  });

  return (
    <form className={styles.form} onSubmit={submit} noValidate>
      <fieldset className={styles.group}>
        <legend className={styles.groupTitle}>{ru.room.time}</legend>
        <div className={styles.presets}>
          {PRESETS.map((preset) => {
            const key = presetKey(preset);
            return (
              <button
                key={key}
                type="button"
                className={styles.preset}
                aria-pressed={mode === 'preset' && selectedPreset === key}
                aria-label={ru.room.presetLabel(preset.minutes, preset.incrementSeconds)}
                onClick={() => selectPreset(preset)}
              >
                <span className="tnum">
                  {preset.minutes} + {preset.incrementSeconds}
                </span>
              </button>
            );
          })}
        </div>

        <div className={styles.customHeader}>
          <button
            type="button"
            className={styles.customToggle}
            aria-expanded={mode === 'custom'}
            aria-controls="create-room-custom"
            onClick={toggleCustom}
          >
            <span>{ru.room.customControl}</span>
            <ChevronIcon />
          </button>
          <span className={styles.customRange}>{ru.room.customRange}</span>
        </div>

        <div className={styles.customFields} id="create-room-custom" hidden={mode !== 'custom'}>
            <label className={styles.field}>
              <span className={styles.label}>{ru.room.minutes}</span>
              <input
                className={`${styles.input}${formState.errors.minutes ? ` ${styles.inputInvalid}` : ''}`}
                type="number"
                inputMode="numeric"
                min={1}
                max={180}
                step={1}
                aria-invalid={formState.errors.minutes ? true : undefined}
                aria-describedby={formState.errors.minutes ? minutesErrorId : undefined}
                {...register('minutes', {
                  valueAsNumber: true,
                  validate: (value) =>
                    (Number.isInteger(value) && value >= 1 && value <= 180) ||
                    ru.room.minutesError,
                })}
              />
              {formState.errors.minutes && (
                <span id={minutesErrorId} className={styles.fieldError} role="alert">
                  {formState.errors.minutes.message}
                </span>
              )}
            </label>
            <label className={styles.field}>
              <span className={styles.label}>{ru.room.increment}</span>
              <input
                className={`${styles.input}${formState.errors.incrementSeconds ? ` ${styles.inputInvalid}` : ''}`}
                type="number"
                inputMode="numeric"
                min={0}
                max={60}
                step={1}
                aria-invalid={formState.errors.incrementSeconds ? true : undefined}
                aria-describedby={
                  formState.errors.incrementSeconds ? incrementErrorId : undefined
                }
                {...register('incrementSeconds', {
                  valueAsNumber: true,
                  validate: (value) =>
                    (Number.isInteger(value) && value >= 0 && value <= 60) ||
                    ru.room.incrementError,
                })}
              />
              {formState.errors.incrementSeconds && (
                <span id={incrementErrorId} className={styles.fieldError} role="alert">
                  {formState.errors.incrementSeconds.message}
                </span>
              )}
            </label>
          </div>
      </fieldset>

      <fieldset className={styles.group}>
        <legend className={styles.groupTitle}>{ru.room.color}</legend>
        <div className={styles.colorChoices}>
          {(
            [
              ['w', ru.room.white],
              ['random', ru.room.colorRandom],
              ['b', ru.room.black],
            ] as const
          ).map(([value, label]) => (
            <label key={value} className={styles.colorChoice}>
              <input
                className={styles.colorInput}
                type="radio"
                value={value}
                {...register('creatorColor')}
              />
              <span className={styles.colorFace}>{label}</span>
            </label>
          ))}
        </div>
      </fieldset>

      <label className={styles.toggleRow}>
        <input className={styles.toggleInput} type="checkbox" {...register('allowObservers')} />
        <span className={styles.toggleCopy}>
          <span className={styles.toggleLabel}>{ru.room.observers}</span>
          <span className={styles.toggleHint}>{ru.room.observersHint}</span>
        </span>
        <span className={styles.toggleTrack} aria-hidden="true">
          <span className={styles.toggleThumb} />
        </span>
      </label>

      {mutation.error && (
        <p className="alert alert--error" role="alert">
          {mutation.error instanceof ApiError ? mutation.error.message : ru.common.unknownError}
        </p>
      )}

      <div className={styles.actions}>
        <button className={styles.submit} type="submit" disabled={mutation.isPending}>
          {mutation.isPending ? ru.room.creating : ru.room.create}
        </button>
      </div>
    </form>
  );
}
