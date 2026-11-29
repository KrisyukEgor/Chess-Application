import { useSearchParams } from 'react-router-dom';

import { ResetPasswordForm } from '@/features/reset-password';
import { ru } from '@/shared/i18n';
import { AuthCard } from '@/shared/ui';

export function ResetPasswordPage() {
  const [searchParams] = useSearchParams();
  const token = searchParams.get('token');

  return (
    <AuthCard variant="letter" title={ru.reset.title} subtitle={ru.reset.fromEmail}>
      <ResetPasswordForm token={token} />
    </AuthCard>
  );
}
