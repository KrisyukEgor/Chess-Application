import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';

import { ru } from '@/shared/i18n';

interface AuthCardProps {
  title: string;
  subtitle?: string;
  note?: ReactNode;
  noteLinks?: ReactNode;
  variant?: 'card' | 'invitation' | 'letter';
  children: ReactNode;
}

export function AuthCard({
  title,
  subtitle,
  note,
  noteLinks,
  variant = 'card',
  children,
}: AuthCardProps) {
  if (variant === 'letter') {
    return (
      <section className="auth-card auth-card--letter">
        <Link className="brand" to="/">
          {ru.appName}
        </Link>
        <h1 className="auth-card__title">{title}</h1>
        {subtitle && <p className="auth-card__subtitle">{subtitle}</p>}
        {children}
        {note && <p className="auth-card__route">{note}</p>}
      </section>
    );
  }

  if (variant === 'invitation') {
    return (
      <section className="auth-card auth-card--invitation">
        <div className="auth-card__note">
          <Link className="brand" to="/">
            {ru.appName}
          </Link>
          {note && <p className="auth-card__note-text">{note}</p>}
          {noteLinks && <div className="auth-card__note-links">{noteLinks}</div>}
        </div>
        <div className="auth-card__sheet">
          <h1 className="auth-card__title">{title}</h1>
          {subtitle && <p className="auth-card__subtitle">{subtitle}</p>}
          {children}
        </div>
      </section>
    );
  }

  return (
    <section className="auth-card">
      <Link className="brand" to="/">
        {ru.appName}
      </Link>
      <h1 className="auth-card__title">{title}</h1>
      {subtitle && <p className="auth-card__subtitle">{subtitle}</p>}
      {children}
    </section>
  );
}
