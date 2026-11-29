import type { ForgotPasswordRequestDto } from '@chess/shared';
import { useMutation } from '@tanstack/react-query';

import { apiRequest } from '@/shared/api';

export function useForgotPassword() {
  return useMutation({
    mutationFn: (email: string) =>
      apiRequest<{ success: boolean }>('/auth/password/forgot', {
        method: 'POST',
        body: JSON.stringify({ email } satisfies ForgotPasswordRequestDto),
      }),
  });
}
