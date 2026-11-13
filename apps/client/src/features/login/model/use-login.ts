import type { AuthResponseDto, LoginRequestDto } from '@chess/shared';
import { useMutation, useQueryClient } from '@tanstack/react-query';

import { sessionKey } from '@/entities/user';
import { apiRequest, setAccessToken } from '@/shared/api';

export function useLogin() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (values: LoginRequestDto) =>
      apiRequest<AuthResponseDto>('/auth/login', {
        method: 'POST',
        body: JSON.stringify(values),
      }),
    onSuccess: (data) => {
      setAccessToken(data.accessToken);
      queryClient.setQueryData(sessionKey, data.user);
    },
  });
}
