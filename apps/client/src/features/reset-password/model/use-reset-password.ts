import type { ResetPasswordRequestDto } from '@chess/shared';
import { useMutation, useQueryClient } from '@tanstack/react-query';

import { clearSessionCache } from '@/entities/user';
import { apiRequest } from '@/shared/api';

export function useResetPassword() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (values: ResetPasswordRequestDto) =>
      apiRequest<{ success: boolean }>('/auth/password/reset', {
        method: 'POST',
        body: JSON.stringify(values),
      }),
    onSuccess: () => clearSessionCache(queryClient),
  });
}
