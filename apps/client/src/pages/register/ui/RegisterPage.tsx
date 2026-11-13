import { RegisterForm } from '@/features/register';
import { ru } from '@/shared/i18n';
import { AuthCard } from '@/shared/ui';

export function RegisterPage() {
  return (
    <AuthCard title={ru.register.title} subtitle={ru.register.subtitle}>
      <RegisterForm />
    </AuthCard>
  );
}
