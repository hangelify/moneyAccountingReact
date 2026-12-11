import { useQuery, type UseQueryResult } from '@tanstack/react-query';
import { categoryGroupsApi } from '@/api/categoryGroups';
import type { CategoryGroupList } from '@/types/categoryGroups';

/** Category groups of household `hid` with their categories. */
export function useCategoryGroupsQuery(
  hid: string
): UseQueryResult<CategoryGroupList> {
  return useQuery({
    queryKey: ['households', hid, 'category-groups'],
    queryFn: () => categoryGroupsApi.list(hid),
  });
}
