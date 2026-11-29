import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import {
  answerInvitation,
  answerRequest,
  blockFriend,
  createInvitation,
  type CreateInvitationInput,
  friendGames,
  listFriends,
  listInvitations,
  listRequests,
  removeFriend,
  searchFriends,
  sendFriendRequest,
  unblockFriend,
} from '@/entities/friend';

export function useFriends() {
  return useQuery({ queryKey: ['friends'], queryFn: listFriends });
}

export function useRequests(direction: 'incoming' | 'outgoing') {
  return useQuery({
    queryKey: ['friend-requests', direction],
    queryFn: () => listRequests(direction),
  });
}

export function useFriendSearch(query: string) {
  return useQuery({
    queryKey: ['friend-search', query],
    queryFn: () => searchFriends(query),
    enabled: query.length >= 2,
  });
}

export function useFriendGames(id: string | null) {
  return useQuery({
    queryKey: ['friend-games', id],
    queryFn: () => friendGames(id!),
    enabled: Boolean(id),
  });
}

export function useInvitations(direction: 'incoming' | 'outgoing') {
  return useQuery({
    queryKey: ['friend-invitations', direction],
    queryFn: () => listInvitations(direction),
  });
}

export function useInvitationActions() {
  const queryClient = useQueryClient();
  const invalidate = () => queryClient.invalidateQueries({ queryKey: ['friend'] });
  return {
    send: useMutation({ mutationFn: createInvitation, onSuccess: invalidate }),
    answer: useMutation({
      mutationFn: ({
        id,
        action,
      }: {
        id: string;
        action: 'accept' | 'decline' | 'cancel';
      }) => answerInvitation(id, action),
      onSuccess: invalidate,
    }),
  };
}

export type { CreateInvitationInput };

export function useFriendActions() {
  const queryClient = useQueryClient();
  const invalidate = () => queryClient.invalidateQueries({ queryKey: ['friend'] });
  const invalidateRequests = invalidate;

  return {
    send: useMutation({ mutationFn: sendFriendRequest, onSuccess: invalidateRequests }),
    answer: useMutation({
      mutationFn: ({ id, action }: { id: string; action: 'accept' | 'decline' | 'cancel' }) =>
        answerRequest(id, action),
      onSuccess: () => {
        invalidate();
        invalidateRequests();
      },
    }),
    remove: useMutation({ mutationFn: removeFriend, onSuccess: invalidate }),
    block: useMutation({ mutationFn: blockFriend, onSuccess: invalidate }),
    unblock: useMutation({ mutationFn: unblockFriend, onSuccess: invalidate }),
  };
}
