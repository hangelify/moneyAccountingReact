import { useQuery, type UseQueryResult } from '@tanstack/react-query';
import { useActiveHouseholdId } from '@/contexts/HouseholdContext';
import { billsApi } from '@/api/bills';
import type { ConfirmedBillsFilters } from '@/api/buildBillsQueryParams';
import type { Paginated } from '@/types/pagination';
import type { BillResponseDto } from '@/types/bills';
import type { BillsByCategoryResponse } from '@/types/billsByCategory';

export function useConfirmedBills(
  filters: ConfirmedBillsFilters,
  page: number,
  limit: number
): UseQueryResult<Paginated<BillResponseDto> | BillsByCategoryResponse> {
  const hid = useActiveHouseholdId();
  return useQuery({
    // filters carry category_id, so the key separates the two endpoints.
    queryKey: ['households', hid, 'bills', filters, page, limit],
    queryFn: () => {
      if (hid === null)
        return Promise.reject(new Error('bills need a household'));
      const { category_id } = filters;
      return category_id
        ? billsApi.listByCategory(hid, { ...filters, category_id }, page, limit)
        : billsApi.list(hid, filters, page, limit);
    },
    enabled: hid !== null,
    // Keep previous rows only within one household, never across a switch.
    placeholderData: (prev, prevQuery) =>
      prevQuery?.queryKey[1] === hid ? prev : undefined,
  });
}
