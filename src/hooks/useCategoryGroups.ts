import {
  useMutation,
  useQuery,
  useQueryClient,
  type QueryClient,
  type UseMutationResult,
  type UseQueryResult,
} from '@tanstack/react-query';
import { categoryGroupsApi } from '@/api/categoryGroups';
import { ApiError } from '@/auth/apiError';
import {
  withMovedCategory,
  withoutGroup,
  withPositions,
  withSavedGroup,
} from '@/lib/categoryGroupList';
import { orderChanges } from '@/lib/categoryGroupOrder';
import type {
  CategoryGroup,
  CategoryGroupList,
  CategoryRef,
  SavedCategoryGroup,
} from '@/types/categoryGroups';
import { categoryLimitsKey } from './useCategoryLimits';
import { ALWAYS_FROM_SERVER } from './alwaysFromServer';
import { limitReportKey } from './useLimitReport';

const categoryGroupsKey = (hid: string) =>
  ['households', hid, 'category-groups'] as const;

/** Category groups of household `hid` with their categories. */
export function useCategoryGroupsQuery(
  hid: string,
  enabled = true
): UseQueryResult<CategoryGroupList> {
  return useQuery({
    queryKey: categoryGroupsKey(hid),
    queryFn: () => categoryGroupsApi.list(hid),
    enabled,
    ...ALWAYS_FROM_SERVER,
  });
}

/** Bills carry their lines' groups. The ones not on screen are dropped, not
 *  just marked stale: an old group must not flash or get into the edit form. */
function refreshBills(client: QueryClient, hid: string): void {
  for (const part of ['bill', 'bills']) {
    const queryKey = ['households', hid, part];
    client.removeQueries({ queryKey, type: 'inactive' });
    // Cancel first: an invalidation doesn't restart a first load, and its
    // answer may predate the change.
    void client
      .cancelQueries({ queryKey })
      .then(() => client.invalidateQueries({ queryKey }));
  }
}

/** Refreshes everything that shows groups; resolves once the groups are in. */
function refreshGroups(client: QueryClient, hid: string): Promise<void> {
  refreshBills(client, hid);
  void client.invalidateQueries({
    queryKey: ['households', hid, 'categories'],
  });
  void client.invalidateQueries({ queryKey: categoryLimitsKey(hid) });
  void client.invalidateQueries({ queryKey: limitReportKey(hid) });
  return client.invalidateQueries({ queryKey: categoryGroupsKey(hid) });
}

/** Shows what the server has confirmed at once: the refetch may fail. */
function patchGroups(
  client: QueryClient,
  hid: string,
  patch: (list: CategoryGroupList) => CategoryGroupList
): void {
  client.setQueryData<CategoryGroupList>(
    categoryGroupsKey(hid),
    (list) => list && patch(list)
  );
}

const hasStatus = (error: unknown, status: number): boolean =>
  error instanceof ApiError && error.status === status;

/** The group is gone, deleted here or (404) by somebody else. */
function dropGroup(
  client: QueryClient,
  hid: string,
  id: string
): Promise<void> {
  patchGroups(client, hid, (list) => withoutGroup(list, id));
  return refreshGroups(client, hid);
}

export interface SaveCategoryGroupVars {
  /** null creates a group. */
  id: string | null;
  name: string;
}

/** Creates or renames a group; pending until the list shows it. */
export function useSaveCategoryGroup(
  hid: string
): UseMutationResult<SavedCategoryGroup, unknown, SaveCategoryGroupVars> {
  const client = useQueryClient();
  return useMutation<SavedCategoryGroup, unknown, SaveCategoryGroupVars>({
    mutationFn: ({ id, name }) =>
      id === null
        ? categoryGroupsApi.create(hid, { name })
        : categoryGroupsApi.update(hid, id, { name }),
    onSuccess: (saved) => {
      patchGroups(client, hid, (list) => withSavedGroup(list, saved));
      return refreshGroups(client, hid);
    },
    onError: async (error, { id }) => {
      // Somebody took the name: show their group behind the dialog.
      if (hasStatus(error, 409)) void refreshGroups(client, hid);
      if (id !== null && hasStatus(error, 404)) {
        await dropGroup(client, hid, id);
      }
    },
  });
}

/** Saves the order of the list it is given: the groups in the new order, with
 *  the `sort_order` the server has. The list on screen changes at once. */
export function useReorderCategoryGroups(
  hid: string
): UseMutationResult<undefined, unknown, CategoryGroup[]> {
  const client = useQueryClient();
  return useMutation<undefined, unknown, CategoryGroup[]>({
    onMutate: async (groups) => {
      // A refetch in flight would bring the old order back.
      await client.cancelQueries({ queryKey: categoryGroupsKey(hid) });
      patchGroups(client, hid, (list) =>
        withPositions(list, new Map(groups.map((g, place) => [g.id, place])))
      );
    },
    mutationFn: async (groups) => {
      const saved = new Map(groups.map((g) => [g.id, g.sort_order]));
      try {
        // One by one: after a failure nothing more is sent.
        for (const { id, sort_order } of orderChanges(groups)) {
          await categoryGroupsApi.update(hid, id, { sort_order });
          saved.set(id, sort_order);
        }
      } catch (error) {
        // Maybe saved halfway: back to the positions the server has.
        patchGroups(client, hid, (list) => withPositions(list, saved));
        throw error;
      }
    },
    onSettled: () => {
      void refreshGroups(client, hid);
    },
  });
}

/** Deletes a group; pending until the list is without it. */
export function useRemoveCategoryGroup(
  hid: string
): UseMutationResult<void, unknown, string> {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => categoryGroupsApi.remove(hid, id),
    onSuccess: (_answer, id) => dropGroup(client, hid, id),
    onError: async (error: unknown, id) => {
      if (hasStatus(error, 404)) await dropGroup(client, hid, id);
    },
  });
}

export interface MoveCategoryVars {
  category: CategoryRef;
  /** The group it leaves and the one it joins; null = in no group. */
  from: string | null;
  to: string | null;
  /** Limits of the category the user has agreed to end. */
  replaceLimitIds?: string[];
}

/** Moves a category between groups. The list changes once the server has
 *  agreed; the refetch goes on after that, so the next move needn't wait. */
export function useMoveCategory(
  hid: string
): UseMutationResult<void, unknown, MoveCategoryVars> {
  const client = useQueryClient();
  return useMutation({
    mutationFn: async ({
      category,
      from,
      to,
      replaceLimitIds,
    }: MoveCategoryVars) => {
      if (to !== null) {
        await categoryGroupsApi.assignCategories(hid, to, {
          category_ids: [category.id],
          ...(replaceLimitIds && { replace_limit_ids: replaceLimitIds }),
        });
      } else if (from !== null) {
        await categoryGroupsApi.removeCategory(hid, from, category.id);
      }
    },
    onSuccess: (_answer, { category, to }) => {
      patchGroups(client, hid, (list) => withMovedCategory(list, category, to));
      void refreshGroups(client, hid);
    },
    onError: (error: unknown) => {
      if (hasStatus(error, 404)) void refreshGroups(client, hid);
    },
  });
}
