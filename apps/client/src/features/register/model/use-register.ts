import type { RegisterRequestDto } from '@chess/shared';
import { useMutation } from '@tanstack/react-query';

import { apiRequest } from '@/shared/api';

export function useRegister() {
  return useMutation({
    mutationFn: (values: RegisterRequestDto) =>
      apiRequest<{ success: boolean }>('/auth/register', {
        method: 'POST',
        body: JSON.stringify(values),
      }),
  });
}
