import { ReactNode } from 'react';
import { Link } from 'react-router-dom';

import { ru } from '@/shared/i18n';

interface AuthCardProps {
  title: string;
  subtitle?: string;
  children: ReactNode;
}

export function AuthCard({ title, subtitle, children }: AuthCardProps) {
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
