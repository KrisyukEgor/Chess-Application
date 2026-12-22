import type { ReactNode } from 'react';

import styles from './AuthCard.module.css';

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
  children,
}: AuthCardProps) {
  return (
    <section className={`auth-card ${styles.card}`}>
      <div className="auth-card__head">
        <h1 className="auth-card__title">{title}</h1>
        {subtitle && <p className="auth-card__subtitle">{subtitle}</p>}
      </div>
      {children}
      {(note || noteLinks) && (
        <footer className="auth-card__footer">
          {note && <p className={`auth-card__route ${styles.route}`}>{note}</p>}
          {noteLinks && <div className="auth-card__note-links">{noteLinks}</div>}
        </footer>
      )}
    </section>
  );
}
