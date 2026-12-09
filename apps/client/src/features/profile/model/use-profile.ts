import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useNavigate } from 'react-router-dom';

import {
  getCountries,
  getMyProfile,
  getPublicProfile,
  profileKeys,
  updateProfile,
} from '@/entities/profile';
import { clearSessionCache, deleteAccount } from '@/entities/user';

export function useMyProfile() {
  return useQuery({ queryKey: profileKeys.me, queryFn: ({ signal }) => getMyProfile(signal) });
}

export function usePublicProfile(id: string) {
  return useQuery({
    queryKey: profileKeys.byId(id),
    queryFn: ({ signal }) => getPublicProfile(id, signal),
    enabled: Boolean(id),
  });
}

export function useCountries() {
  return useQuery({ queryKey: profileKeys.countries, queryFn: ({ signal }) => getCountries(signal) });
}

export function useUpdateProfile() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: updateProfile,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: profileKeys.all }),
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
