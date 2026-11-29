import { useSearchParams } from 'react-router-dom';

import { VerifyEmailStatus } from '@/features/verify-email';
import { ru } from '@/shared/i18n';
import { AuthCard } from '@/shared/ui';

export function ConfirmEmailPage() {
  const [searchParams] = useSearchParams();
  const token = searchParams.get('token');

  return (
    <AuthCard variant="letter" title={ru.verify.title}>
      <VerifyEmailStatus token={token} />
    </AuthCard>
  );
}
