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
import { orderChanges } from '@/lib/categoryGroupOrder';
import type {
  CategoryGroup,
  CategoryGroupList,
  SavedCategoryGroup,
} from '@/types/categoryGroups';
import { categoryLimitsKey } from './useCategoryLimits';
import { limitReportKey } from './useLimitReport';

const categoryGroupsKey = (hid: string) =>
  ['households', hid, 'category-groups'] as const;

/** Category groups of household `hid` with their categories. */
export function useCategoryGroupsQuery(
  hid: string
): UseQueryResult<CategoryGroupList> {
  return useQuery({
    queryKey: categoryGroupsKey(hid),
    queryFn: () => categoryGroupsApi.list(hid),
  });
}

/** Refreshes everything that shows groups; resolves once the groups are in. */
function refreshGroups(client: QueryClient, hid: string): Promise<void> {
  void client.invalidateQueries({
    queryKey: ['households', hid, 'categories'],
  });
  void client.invalidateQueries({ queryKey: categoryLimitsKey(hid) });
  void client.invalidateQueries({ queryKey: limitReportKey(hid) });
  return client.invalidateQueries({ queryKey: categoryGroupsKey(hid) });
}

/** True when the list on screen is out of date: the group is gone (404), or
 *  somebody took the name (409). */
const isStaleList = (error: unknown): boolean =>
  error instanceof ApiError && (error.status === 404 || error.status === 409);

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
    onSuccess: () => refreshGroups(client, hid),
    onError: (error) => {
      if (isStaleList(error)) void refreshGroups(client, hid);
    },
  });
}

/** Saves the order of the list it is given: the groups in the new order, with
 *  the `sort_order` the server has. The list on screen changes at once. */
export function useReorderCategoryGroups(
  hid: string
): UseMutationResult<undefined, unknown, CategoryGroup[]> {
  const client = useQueryClient();
  const key = categoryGroupsKey(hid);
  return useMutation<
    undefined,
    unknown,
    CategoryGroup[],
    CategoryGroupList | undefined
  >({
    onMutate: async (groups) => {
      // A refetch in flight would bring the old order back.
      await client.cancelQueries({ queryKey: key });
      const before = client.getQueryData<CategoryGroupList>(key);
      client.setQueryData<CategoryGroupList>(
        key,
        (list) =>
          list && {
            ...list,
            groups: groups.map((g, place) => ({ ...g, sort_order: place })),
          }
      );
      return before;
    },
    // One by one: after a failure nothing more is sent.
    mutationFn: async (groups) => {
      for (const { id, sort_order } of orderChanges(groups)) {
        await categoryGroupsApi.update(hid, id, { sort_order });
      }
    },
    // The order may be saved halfway: the refetch below brings the real one,
    // and this is what stays if it fails too.
    onError: (_error, _groups, before) => {
      client.setQueryData(key, before);
    },
    onSettled: () => {
      void refreshGroups(client, hid);
    },
  });
}
