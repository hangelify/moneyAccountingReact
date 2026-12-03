import { useQuery, type UseQueryResult } from '@tanstack/react-query';
import { householdsApi } from '@/api/households';
import type { HouseholdDetail } from '@/types/households';

/** GET /households/:hid (with members), only while `enabled`. */
export function useHouseholdDetail(
  hid: string,
  enabled: boolean
): UseQueryResult<HouseholdDetail> {
  return useQuery({
    queryKey: ['households', hid, 'detail'],
    queryFn: () => householdsApi.get(hid),
    enabled,
    // Names who gets the budget: never trust a cached member list.
    staleTime: 0,
  });
}
