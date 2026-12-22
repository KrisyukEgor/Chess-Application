import { useEffect } from 'react';
import { useForm } from 'react-hook-form';

import type { AdminActions } from '@/features/admin/model/use-admin';
import { useSettings } from '@/features/admin/model/use-admin';
import styles from '@/features/admin/ui/AdminPanel.module.css';
import { ZoneError } from '@/features/admin/ui/shared';
import { ru } from '@/shared/i18n';

type SettingsForm = {
  maxObservers: number;
  roomTtlMinutes: number;
  notificationRetentionDays: number;
  mailDailyLimit: number;
};

const SETTING_KEYS = [
  'maxObservers',
  'roomTtlMinutes',
  'notificationRetentionDays',
  'mailDailyLimit',
] as const;

const SETTING_LIMITS: Record<keyof SettingsForm, [number, number]> = {
  maxObservers: [0, 50],
  roomTtlMinutes: [5, 240],
  notificationRetentionDays: [30, 365],
  mailDailyLimit: [10, 1000],
};

export function AdminSettingsCard({ actions }: { actions: AdminActions }) {
  const settings = useSettings();
  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isDirty },
  } = useForm<SettingsForm>();

  useEffect(() => {
    if (settings.data) reset(settings.data);
  }, [settings.data, reset]);

  const saveSettings = handleSubmit((values) => actions.settings.mutate(values));

  return (
    <section className={styles.card} aria-labelledby="admin-settings-title">
      <div className={styles.cardHead}>
        <h2 className={styles.panelTitle} id="admin-settings-title">
          {ru.admin.settings}
        </h2>
        <p className={styles.panelHint}>{ru.admin.settingsHint}</p>
      </div>
      {settings.isLoading && (
        <div className={styles.settingsSkeleton} aria-hidden="true">
          <span />
          <span />
          <span />
          <span />
        </div>
      )}
      {settings.error && (
        <ZoneError message={ru.admin.settingsLoadError} onRetry={() => void settings.refetch()} />
      )}
      {settings.data && (
        <form className={styles.settingsForm} onSubmit={saveSettings} noValidate>
          {SETTING_KEYS.map((key) => {
            const [min, max] = SETTING_LIMITS[key];
            const error = errors[key];
            const hintId = `admin-setting-${key}-hint`;
            const errorId = `admin-setting-${key}-error`;
            return (
              <label className="field" key={key}>
                <span className="field__label">{ru.admin.settingKeys[key]}</span>
                <input
                  className={`field__input${error ? ' field__input--invalid' : ''}`}
                  type="number"
                  inputMode="numeric"
                  step={1}
                  min={min}
                  max={max}
                  aria-invalid={Boolean(error)}
                  aria-describedby={error ? `${hintId} ${errorId}` : hintId}
                  {...register(key, {
                    valueAsNumber: true,
                    validate: (value) =>
                      (Number.isInteger(value) && value >= min && value <= max) ||
                      ru.admin.settingInvalid(min, max),
                  })}
                />
                <span className={styles.settingHint} id={hintId}>
                  {ru.admin.settingHints[key]}
                </span>
                {error && (
                  <span className="field__error" id={errorId} role="alert">
                    {error.message}
                  </span>
                )}
              </label>
            );
          })}
          <button
            className={`button ${styles.saveButton}`}
            type="submit"
            disabled={actions.settings.isPending}
          >
            {actions.settings.isPending ? ru.admin.saving : ru.profile.save}
          </button>
        </form>
      )}
      {actions.settings.isSuccess && !isDirty && (
        <p className="alert alert--success" role="status">
          {ru.profile.saved}
        </p>
      )}
      {actions.settings.error && (
        <p className="alert alert--error" role="alert">
          {ru.admin.settingsError}
        </p>
      )}
    </section>
  );
}
