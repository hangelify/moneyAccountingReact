import { useQuery, type UseQueryResult } from '@tanstack/react-query';
import { useActiveHouseholdId } from '@/contexts/HouseholdContext';
import { categoriesApi } from '@/api/categories';
import type { RecentCategory } from '@/types/categories';

/** The active budget's recently used categories, newest first. */
export function useRecentCategories(
  enabled: boolean
): UseQueryResult<RecentCategory[]> {
  const hid = useActiveHouseholdId();
  return useQuery({
    queryKey: ['households', hid, 'categories', 'recent'],
    queryFn: () =>
      hid === null ? Promise.resolve([]) : categoriesApi.recent(hid),
    enabled: enabled && hid !== null,
    staleTime: 60 * 1000,
  });
}
