import type { UseQueryResult } from '@tanstack/react-query';
import { ApiError } from '@/auth/apiError';
import type { BillResponseDto } from '@/types/bills';
import {
  isByCategory,
  type BillsByCategoryResponse,
  type ListCategory,
} from '@/types/billsByCategory';
import type { Paginated } from '@/types/pagination';

export interface CategoryView {
  // The category is not in this budget (404): the list is shown empty.
  unavailable: boolean;
  // The response for the current category; null while another one is shown.
  data: BillsByCategoryResponse | null;
  // What each row needs for its "of which" line.
  rows: ListCategory | undefined;
}

/** The category filter's state, or null when the list is not filtered. */
export function categoryView(
  categoryId: string | null,
  q: UseQueryResult<Paginated<BillResponseDto> | BillsByCategoryResponse>
): CategoryView | null {
  if (!categoryId) return null;
  const unavailable =
    q.isError && q.error instanceof ApiError && q.error.status === 404;
  // Placeholder rows may still belong to the previous list.
  const data =
    q.data && isByCategory(q.data) && q.data.category.id === categoryId
      ? q.data
      : null;
  return {
    unavailable,
    data,
    rows: data
      ? { name: data.category.name, currency: data.household_currency }
      : undefined,
  };
}
