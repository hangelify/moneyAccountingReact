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
import type {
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
