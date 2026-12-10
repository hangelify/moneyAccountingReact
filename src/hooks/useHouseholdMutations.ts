import {
  useMutation,
  useQueryClient,
  type UseMutationResult,
} from '@tanstack/react-query';
import {
  HOUSEHOLDS_KEY,
  OWN_FORBIDDEN_META,
} from '@/contexts/HouseholdContext';
import { householdsApi } from '@/api/households';
import { ApiError } from '@/auth/apiError';
import type {
  CreateHouseholdRequest,
  DeleteHouseholdResponse,
  Household,
  HouseholdResponse,
  UpdateMyHouseholdRequest,
} from '@/types/households';
import { mergeHouseholdResponse } from './mergeHouseholdResponse';

/** POST a household; the creator is its owner and it has no bills yet. */
export function useCreateHousehold(): UseMutationResult<
  HouseholdResponse,
  unknown,
  CreateHouseholdRequest
> {
  const queryClient = useQueryClient();
  return useMutation<HouseholdResponse, unknown, CreateHouseholdRequest>({
    mutationFn: (body) => householdsApi.create(body),
    meta: OWN_FORBIDDEN_META,
    onSuccess: (saved) => {
      queryClient.setQueryData<Household[]>(HOUSEHOLDS_KEY, (list) =>
        list ? [...list, { ...saved, role: 'owner', bill_count: 0 }] : list
      );
      void queryClient.invalidateQueries({
        queryKey: HOUSEHOLDS_KEY,
        exact: true,
      });
    },
  });
}

/** Rename the household for the current member only. */
export function useUpdateMyHouseholdName(
  hid: string
): UseMutationResult<HouseholdResponse, unknown, UpdateMyHouseholdRequest> {
  const queryClient = useQueryClient();
  return useMutation<HouseholdResponse, unknown, UpdateMyHouseholdRequest>({
    mutationFn: (body) => householdsApi.updateMine(hid, body),
    meta: OWN_FORBIDDEN_META,
    onSuccess: (saved) => {
      queryClient.setQueryData<Household[]>(HOUSEHOLDS_KEY, (list) =>
        mergeHouseholdResponse(list, saved)
      );
    },
  });
}

/** Resolves to null when the household was already gone (404). */
async function removeHousehold(
  hid: string
): Promise<DeleteHouseholdResponse | null> {
  try {
    return await householdsApi.remove(hid);
  } catch (error) {
    if (error instanceof ApiError && error.status === 404) return null;
    throw error;
  }
}

/**
 * DELETE a household (variable is its id) and drop everything cached for it.
 * A 404 (deleted elsewhere, e.g. another tab) counts as done; the list is
 * refetched since the cached one was stale.
 */
export function useDeleteHousehold(): UseMutationResult<
  DeleteHouseholdResponse | null,
  unknown,
  string
> {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: removeHousehold,
    meta: OWN_FORBIDDEN_META,
    onSuccess: (result, hid) => {
      queryClient.setQueryData<Household[]>(HOUSEHOLDS_KEY, (list) =>
        list?.filter((h) => h.id !== hid)
      );
      queryClient.removeQueries({ queryKey: ['households', hid] });
      if (result === null) {
        void queryClient.invalidateQueries({
          queryKey: HOUSEHOLDS_KEY,
          exact: true,
        });
      }
    },
  });
}

/** The owner removes a member (variable is their user id). */
export function useRemoveMember(
  hid: string
): UseMutationResult<void, unknown, string> {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (uid: string) => householdsApi.removeMember(hid, uid),
    meta: OWN_FORBIDDEN_META,
    onSuccess: () => {
      void queryClient.invalidateQueries({
        queryKey: ['households', hid, 'detail'],
      });
      void queryClient.invalidateQueries({
        queryKey: HOUSEHOLDS_KEY,
        exact: true,
      });
    },
  });
}

/** A member leaves a budget: it leaves their list and its cache. */
export function useLeaveHousehold(): UseMutationResult<
  void,
  unknown,
  { hid: string; uid: string }
> {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ hid, uid }: { hid: string; uid: string }) =>
      householdsApi.removeMember(hid, uid),
    meta: OWN_FORBIDDEN_META,
    onSuccess: (_result, { hid }) => {
      queryClient.setQueryData<Household[]>(HOUSEHOLDS_KEY, (list) =>
        list?.filter((h) => h.id !== hid)
      );
      queryClient.removeQueries({ queryKey: ['households', hid] });
    },
  });
}
