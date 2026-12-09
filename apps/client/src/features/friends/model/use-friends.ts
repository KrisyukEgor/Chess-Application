import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import {
  answerInvitation,
  answerRequest,
  blockFriend,
  createInvitation,
  type CreateInvitationInput,
  friendGames,
  friendKeys,
  listFriends,
  listInvitations,
  listRequests,
  removeFriend,
  searchFriends,
  sendFriendRequest,
  unblockFriend,
} from '@/entities/friend';

export function useFriends() {
  return useQuery({ queryKey: friendKeys.list, queryFn: ({ signal }) => listFriends(signal) });
}

export function useRequests(direction: 'incoming' | 'outgoing') {
  return useQuery({
    queryKey: friendKeys.requests(direction),
    queryFn: ({ signal }) => listRequests(direction, signal),
  });
}

export function useFriendSearch(query: string) {
  return useQuery({
    queryKey: friendKeys.search(query),
    queryFn: ({ signal }) => searchFriends(query, signal),
    enabled: query.length >= 2,
  });
}

export function useFriendGames(id: string | null) {
  return useQuery({
    queryKey: friendKeys.games(id ?? ''),
    queryFn: ({ signal }) => friendGames(id!, signal),
    enabled: Boolean(id),
  });
}

export function useInvitations(direction: 'incoming' | 'outgoing') {
  return useQuery({
    queryKey: friendKeys.invitations(direction),
    queryFn: ({ signal }) => listInvitations(direction, signal),
  });
}

export function useInvitationActions() {
  const queryClient = useQueryClient();
  const invalidate = () => queryClient.invalidateQueries({ queryKey: friendKeys.all });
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
  const invalidate = () => queryClient.invalidateQueries({ queryKey: friendKeys.all });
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
