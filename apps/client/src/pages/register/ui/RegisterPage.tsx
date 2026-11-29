import { Link } from 'react-router-dom';

import { RegisterForm } from '@/features/register';
import { ru } from '@/shared/i18n';
import { AuthCard } from '@/shared/ui';

export function RegisterPage() {
  return (
    <AuthCard
      variant="invitation"
      title={ru.register.title}
      subtitle={ru.register.subtitle}
      note={ru.register.tagline}
      noteLinks={
        <>
          <span>{ru.register.haveAccount}</span>
          <Link to="/login">{ru.register.login}</Link>
        </>
      }
    >
      <RegisterForm />
    </AuthCard>
  );
}
