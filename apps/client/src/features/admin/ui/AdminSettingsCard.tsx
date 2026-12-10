import { useEffect } from 'react';
import { useForm } from 'react-hook-form';

import { useAdminActions, useSettings } from '@/features/admin/model/use-admin';
import { ru } from '@/shared/i18n';

import styles from './AdminPanel.module.css';
import { ZoneError } from './AdminStates';

type SettingsForm = {
  maxObservers: number;
  roomTtlMinutes: number;
  notificationRetentionDays: number;
  mailDailyLimit: number;
};

export function AdminSettingsCard({
  actions,
}: {
  actions: ReturnType<typeof useAdminActions>;
}) {
  const settings = useSettings();
  const { register, handleSubmit, reset } = useForm<SettingsForm>();

  useEffect(() => {
    if (settings.data) reset(settings.data);
  }, [settings.data, reset]);

  const saveSettings = handleSubmit((values) => actions.settings.mutate(values));

  return (
    <section className={styles.card}>
      <h2 className="panel__title">{ru.admin.settings}</h2>
      {settings.isLoading && (
        <div className={styles.skeletonRow} aria-hidden="true">
          <span />
          <span />
          <span />
        </div>
      )}
      {settings.error && (
        <ZoneError message={ru.admin.settingsLoadError} onRetry={() => void settings.refetch()} />
      )}
      {settings.data && (
        <form className="form" onSubmit={saveSettings}>
          {(
            [
              'maxObservers',
              'roomTtlMinutes',
              'notificationRetentionDays',
              'mailDailyLimit',
            ] as const
          ).map((key) => (
            <label className="field" key={key}>
              <span className="field__label">{ru.admin.settingKeys[key]}</span>
              <input className="field__input" type="number" {...register(key, { valueAsNumber: true })} />
            </label>
          ))}
          <button className="button" type="submit" disabled={actions.settings.isPending}>
            {ru.profile.save}
          </button>
        </form>
      )}
      {actions.settings.isSuccess && (
        <p className="alert alert--success">{ru.profile.saved}</p>
      )}
      {actions.settings.error && (
        <ZoneError message={ru.admin.settingsError} onRetry={() => void saveSettings()} />
      )}
    </section>
  );
}
