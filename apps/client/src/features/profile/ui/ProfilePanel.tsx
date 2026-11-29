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

function categoryLabel(category: string): string {
  const names: Record<string, string> = {
    bullet: ru.profile.bullet,
    blitz: ru.profile.blitz,
    rapid: ru.profile.rapid,
  };
  return names[category] ?? category;
}

function ProfileView({ profile }: { profile: ProfileDto }) {
  const total = [
    { label: ru.profile.games, value: profile.stats.games },
    { label: ru.profile.wins, value: profile.stats.wins },
    { label: ru.profile.losses, value: profile.stats.losses },
    { label: ru.profile.draws, value: profile.stats.draws },
  ];

  return (
    <section className="profile-sheet">
      <div className="profile-masthead">
        <h1 className="profile-name">{profile.username}</h1>
        <p className="profile-country">
          {ru.profile.country}: {profile.country ? countryName(profile.country) : '—'}
        </p>
      </div>

      <dl className="profile-stats">
        {total.map(({ label, value }) => (
          <div key={label}>
            <dt>{label}</dt>
            <dd>{value}</dd>
          </div>
        ))}
      </dl>

      <div className="profile-colors">
        {(['w', 'b'] as const).map((color) => {
          const stats = profile.stats.byColor[color];
          return (
            <dl key={color} className="profile-color">
              <dt>{color === 'w' ? ru.profile.asWhite : ru.profile.asBlack}</dt>
              <dd>
                {stats.games} · {stats.wins} / {stats.losses} / {stats.draws}
              </dd>
            </dl>
          );
        })}
      </div>

      {Object.keys(profile.stats.byCategory).length > 0 && (
        <div className="profile-categories">
          {Object.entries(profile.stats.byCategory).map(([category, count]) => (
            <span key={category}>
              {categoryLabel(category)} <strong>{count}</strong>
            </span>
          ))}
        </div>
      )}
    </section>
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
    <>
      <ProfileView profile={data} />

      <details className="profile-zone">
        <summary>{ru.profile.edit}</summary>
        <form
          className="sheet-fields"
          onSubmit={handleSubmit((values) => {
            updating.mutate({
              username: values.username,
              countryCode: values.countryCode || null,
            });
            reset(values);
          })}
        >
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
            <select
              className="field__input"
              defaultValue={data.country?.code ?? ''}
              {...register('countryCode')}
            >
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
      </details>

      <details className="profile-zone profile-zone--danger">
        <summary>{ru.profile.deleteAccount}</summary>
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
      </details>
    </>
  );
}

export function PublicProfile({ id }: { id: string }) {
  const { data, isLoading, error } = usePublicProfile(id);
  if (isLoading) return <p className="page-loader">{ru.common.loading}</p>;
  if (error || !data) return <p className="alert alert--error">{ru.profile.notFound}</p>;
  return <ProfileView profile={data} />;
}
