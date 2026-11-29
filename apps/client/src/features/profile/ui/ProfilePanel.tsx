import type { ProfileDto } from '@chess/shared';
import { useState } from 'react';
import { useForm } from 'react-hook-form';

import {
  useCountries,
  useDeleteAccount,
  useMyProfile,
  usePublicProfile,
  useUpdateProfile,
} from '@/features/profile/model/use-profile';
import { getLocale, ru } from '@/shared/i18n';
import { PasswordField } from '@/shared/ui';

type FormValues = { username: string; countryCode: string };

function countryName(country: NonNullable<ProfileDto['country']>): string {
  return getLocale() === 'en' ? country.nameEn : country.nameRu;
}

function ColorStats({ color, stats }: { color: 'w' | 'b'; stats: ProfileDto['stats']['byColor']['w'] }) {
  const cells = [
    { label: ru.profile.games, value: stats.games },
    { label: ru.profile.wins, value: stats.wins },
    { label: ru.profile.losses, value: stats.losses },
    { label: ru.profile.draws, value: stats.draws },
  ];
  return (
    <div className="color-stats">
      <strong>{color === 'w' ? ru.profile.asWhite : ru.profile.asBlack}</strong>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: 6 }}>
        {cells.map(({ label, value }) => (
          <span
            key={label}
            style={{ display: 'flex', flexDirection: 'column', fontVariantNumeric: 'tabular-nums' }}
          >
            <small style={{ fontSize: '0.72rem', color: 'var(--muted)' }}>{label}</small>
            <strong>{value}</strong>
          </span>
        ))}
      </div>
    </div>
  );
}

function ProfileView({ profile }: { profile: ProfileDto }) {
  return (
    <div className="profile-card">
      <h2 className="panel__title">{profile.username}</h2>
      <dl className="profile">
        <dt>{ru.profile.country}</dt>
        <dd>{profile.country ? countryName(profile.country) : '—'}</dd>
        <dt>{ru.profile.games}</dt>
        <dd>{profile.stats.games}</dd>
        <dt>{ru.profile.wins}</dt>
        <dd>{profile.stats.wins}</dd>
        <dt>{ru.profile.losses}</dt>
        <dd>{profile.stats.losses}</dd>
        <dt>{ru.profile.draws}</dt>
        <dd>{profile.stats.draws}</dd>
      </dl>
      <div className="profile-categories">
        {Object.entries(profile.stats.byCategory).map(([category, count]) => (
          <span className="badge" key={category}>
            {category}: {count}
          </span>
        ))}
      </div>
      <div className="profile-colors">
        <ColorStats color="w" stats={profile.stats.byColor.w} />
        <ColorStats color="b" stats={profile.stats.byColor.b} />
      </div>
    </div>
  );
}

export function ProfilePanel() {
  const { data, isLoading, error } = useMyProfile();
  const countries = useCountries();
  const updating = useUpdateProfile();
  const deleting = useDeleteAccount();
  const [password, setPassword] = useState('');
  const [confirmDelete, setConfirmDelete] = useState(false);
  const { register, handleSubmit, reset } = useForm<FormValues>();

  if (isLoading) return <p className="page-loader">{ru.common.loading}</p>;
  if (error || !data) return <p className="alert alert--error">{ru.common.unknownError}</p>;

  return (
    <div className="profile-layout">
      <ProfileView profile={data} />
      <form
        className="panel"
        onSubmit={handleSubmit((values) => {
          updating.mutate({
            username: values.username,
            countryCode: values.countryCode || null,
          });
          reset(values);
        })}
      >
        <h2 className="panel__title">{ru.profile.edit}</h2>
        <label className="field">
          <span className="field__label">{ru.home.username}</span>
          <input
            className="field__input"
            defaultValue={data.username}
            {...register('username')}
          />
        </label>
        <label className="field">
          <span className="field__label">{ru.profile.country}</span>
          <select className="field__input" defaultValue={data.country?.code ?? ''} {...register('countryCode')}>
            <option value="">—</option>
            {countries.data?.map((country) => (
              <option key={country.code} value={country.code}>
                {countryName(country)}
              </option>
            ))}
          </select>
        </label>
        <button className="button" type="submit" disabled={updating.isPending}>
          {ru.profile.save}
        </button>
        {updating.isSuccess && <p className="alert alert--success">{ru.profile.saved}</p>}
        {updating.error && <p className="alert alert--error">{ru.common.unknownError}</p>}
      </form>

      <section className="panel danger-zone">
        <h2 className="panel__title">{ru.profile.deleteAccount}</h2>
        <p className="room-hint">{ru.profile.deleteWarning}</p>
        {!confirmDelete ? (
          <button
            className="button button--ghost"
            type="button"
            onClick={() => setConfirmDelete(true)}
          >
            {ru.profile.deleteAccount}
          </button>
        ) : (
          <form
            onSubmit={(event) => {
              event.preventDefault();
              deleting.mutate(password);
            }}
          >
            <PasswordField
              id="delete-password"
              label={ru.profile.password}
              autoComplete="current-password"
              value={password}
              onChange={(event) => setPassword(event.target.value)}
            />
            <div className="actions">
              <button
                className="button button--danger"
                type="submit"
                disabled={!password || deleting.isPending}
              >
                {ru.profile.deleteConfirm}
              </button>
              <button
                className="button button--ghost"
                type="button"
                onClick={() => {
                  setConfirmDelete(false);
                  setPassword('');
                }}
              >
                {ru.friends.cancel}
              </button>
            </div>
            {deleting.error && (
              <p className="alert alert--error" role="alert">
                {ru.profile.deleteFailed}
              </p>
            )}
          </form>
        )}
      </section>
    </div>
  );
}

export function PublicProfile({ id }: { id: string }) {
  const { data, isLoading, error } = usePublicProfile(id);
  if (isLoading) return <p className="page-loader">{ru.common.loading}</p>;
  if (error || !data) return <p className="alert alert--error">{ru.profile.notFound}</p>;
  return <ProfileView profile={data} />;
}
