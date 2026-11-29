import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useNavigate } from 'react-router-dom';

import {
  getCountries,
  getMyProfile,
  getPublicProfile,
  updateProfile,
} from '@/entities/profile';
import { clearSessionCache, deleteAccount } from '@/entities/user';

export function useMyProfile() {
  return useQuery({ queryKey: ['profile', 'me'], queryFn: getMyProfile });
}

export function usePublicProfile(id: string) {
  return useQuery({
    queryKey: ['profile', id],
    queryFn: () => getPublicProfile(id),
    enabled: Boolean(id),
  });
}

export function useCountries() {
  return useQuery({ queryKey: ['countries'], queryFn: getCountries });
}

export function useUpdateProfile() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: updateProfile,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['profile'] }),
  });
}

export function useDeleteAccount() {
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  return useMutation({
    mutationFn: deleteAccount,
    onSuccess: () => {
      clearSessionCache(queryClient);
      navigate('/login');
    },
  });
}
