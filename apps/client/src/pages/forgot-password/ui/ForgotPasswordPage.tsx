import { ForgotPasswordForm } from '@/features/forgot-password';
import { ru } from '@/shared/i18n';
import { AuthCard } from '@/shared/ui';

export function ForgotPasswordPage() {
  return (
    <AuthCard
      variant="letter"
      title={ru.forgot.title}
      subtitle={ru.forgot.subtitle}
      note={ru.forgot.route}
    >
      <ForgotPasswordForm />
    </AuthCard>
  );
}
