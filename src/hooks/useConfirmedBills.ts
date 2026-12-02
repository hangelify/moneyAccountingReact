import { useQuery, type UseQueryResult } from '@tanstack/react-query';
import { useActiveHouseholdId } from '@/contexts/HouseholdContext';
import { billsApi } from '@/api/bills';
import type { ConfirmedBillsFilters } from '@/api/buildBillsQueryParams';
import { ApiError } from '@/auth/apiError';
import type { ConfirmedBillsResponse } from '@/types/billsSlice';

export function useConfirmedBills(
  filters: ConfirmedBillsFilters,
  page: number,
  limit: number
): UseQueryResult<ConfirmedBillsResponse> {
  const hid = useActiveHouseholdId();
  return useQuery({
    // filters carry the slice, so the key separates the endpoints.
    queryKey: ['households', hid, 'bills', filters, page, limit],
    queryFn: () => {
      if (hid === null)
        return Promise.reject(new Error('bills need a household'));
      const { category_id, outside_limits } = filters;
      // A category wins when both slices are set.
      if (category_id)
        return billsApi.listByCategory(
          hid,
          { ...filters, category_id },
          page,
          limit
        );
      if (outside_limits)
        return billsApi.listOutsideLimits(
          hid,
          { ...filters, outside_limits },
          page,
          limit
        );
      return billsApi.list(hid, filters, page, limit);
    },
    enabled: hid !== null,
    // A 404 is an answer (the slice is gone), not a glitch worth retrying.
    retry: (failureCount, error) =>
      !(error instanceof ApiError && error.status === 404) && failureCount < 1,
    // Keep previous rows only within one household, never across a switch.
    placeholderData: (prev, prevQuery) =>
      prevQuery?.queryKey[1] === hid ? prev : undefined,
  });
}
