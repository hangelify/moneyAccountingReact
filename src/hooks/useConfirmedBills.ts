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
      const { slice } = filters;
      switch (slice?.kind) {
        case 'category':
          return billsApi.listByCategory(
            hid,
            { ...filters, slice },
            page,
            limit
          );
        case 'outside_limits':
          return billsApi.listOutsideLimits(
            hid,
            { ...filters, slice },
            page,
            limit
          );
        case 'group':
          return billsApi.listByGroup(hid, { ...filters, slice }, page, limit);
        case undefined:
          return billsApi.list(hid, filters, page, limit);
      }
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
