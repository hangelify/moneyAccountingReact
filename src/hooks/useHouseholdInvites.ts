import {
  useMutation,
  useQuery,
  useQueryClient,
  type UseMutationResult,
  type UseQueryResult,
} from '@tanstack/react-query';
import { householdsApi } from '@/api/households';
import { OWN_FORBIDDEN_META } from '@/contexts/HouseholdContext';
import type { Invite, InviteCreated } from '@/types/households';

export const invitesKey = (hid: string) =>
  ['households', hid, 'invites'] as const;

/** GET /households/:hid/invites, only while `enabled` (the owner's view). */
export function useInvites(
  hid: string,
  enabled: boolean
): UseQueryResult<Invite[]> {
  return useQuery({
    queryKey: invitesKey(hid),
    queryFn: () => householdsApi.listInvites(hid),
    enabled,
    staleTime: 0,
  });
}

/** Invite an email (variable); the link comes back only in this response. */
export function useCreateInvite(
  hid: string
): UseMutationResult<InviteCreated, unknown, string> {
  const queryClient = useQueryClient();
  return useMutation<InviteCreated, unknown, string>({
    mutationFn: (email) => householdsApi.createInvite(hid, email),
    meta: OWN_FORBIDDEN_META,
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: invitesKey(hid) });
    },
  });
}

/** Revoke an invite (variable is its id). The list is refetched either way: a failure means it was stale. */
export function useRevokeInvite(
  hid: string
): UseMutationResult<void, unknown, string> {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => householdsApi.revokeInvite(hid, id),
    meta: OWN_FORBIDDEN_META,
    onSettled: () => {
      void queryClient.invalidateQueries({ queryKey: invitesKey(hid) });
    },
  });
}

/** Accept an invite by its token; the caller refetches the budgets. */
export function useAcceptInvite(): UseMutationResult<void, unknown, string> {
  return useMutation({
    mutationFn: (token: string) => householdsApi.acceptInvite(token),
    meta: OWN_FORBIDDEN_META,
  });
}
