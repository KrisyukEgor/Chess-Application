import { useSearchParams } from 'react-router-dom';

import { ResetPasswordForm } from '@/features/reset-password';
import { ru } from '@/shared/i18n';
import { AuthCard } from '@/shared/ui';

export function ResetPasswordPage() {
  const [searchParams] = useSearchParams();
  const token = searchParams.get('token');

  return (
    <AuthCard title={ru.reset.title}>
      <ResetPasswordForm token={token} />
    </AuthCard>
  );
}
