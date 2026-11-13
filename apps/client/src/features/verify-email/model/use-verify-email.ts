import type { VerifyEmailRequestDto } from '@chess/shared';
import { useMutation } from '@tanstack/react-query';

import { apiRequest } from '@/shared/api';

export function useVerifyEmail() {
  return useMutation({
    mutationFn: (token: string) =>
      apiRequest<{ success: boolean }>('/auth/verify-email', {
        method: 'POST',
        body: JSON.stringify({ token } satisfies VerifyEmailRequestDto),
      }),
  });
}
