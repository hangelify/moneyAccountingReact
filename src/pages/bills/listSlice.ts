import type { UseQueryResult } from '@tanstack/react-query';
import { ApiError } from '@/auth/apiError';
import type {
  ConfirmedBillsFilters,
  OutsideLimitsFilter,
} from '@/api/buildBillsQueryParams';
import type { Currency } from '@/const/currency';
import { limitPeriodStart } from '@/lib/limitPeriods';
import type { BillResponseDto } from '@/types/bills';
import {
  isByCategory,
  isOutsideLimits,
  type BillByCategoryItem,
  type BillOutsideLimitsItem,
  type BillsByCategoryResponse,
  type BillsOutsideLimitsResponse,
  type ConfirmedBillsResponse,
} from '@/types/billsSlice';

type SliceKind = 'category' | 'outside_limits';

/** What each row of a sliced list needs for its "of which" line. */
export interface SliceRows {
  // null on the outside-limits list.
  categoryName: string | null;
  currency: Currency;
  // The bill's share of the slice, null when the bill has no rate.
  amount: (bill: BillResponseDto) => number | null;
}

export interface SliceView {
  kind: SliceKind;
  // Set when kind is 'outside_limits'.
  outsideLimits: OutsideLimitsFilter | null;
  // The response for this very slice; null while another one is shown.
  data: BillsByCategoryResponse | BillsOutsideLimitsResponse | null;
  // The category is not in this budget (404).
  unavailable: boolean;
  // Another error, with nothing of this slice to show.
  failed: boolean;
  // The shown data is a placeholder from the previous query.
  stale: boolean;
  rows: SliceRows | undefined;
}

// The bill's share of the slice, null when it has no rate or the row is not
// from a sliced list.
function categoryShare(
  bill: BillResponseDto | BillByCategoryItem
): number | null {
  return 'category_amount' in bill ? bill.category_amount : null;
}

function outsideShare(
  bill: BillResponseDto | BillOutsideLimitsItem
): number | null {
  return 'other_amount' in bill ? bill.other_amount : null;
}

// A current response of the slice's kind is this slice's: the query key holds
// the filters and the household. Placeholder rows may still belong to the
// previous list, so only they are matched against the slice.
function categorySlice(
  id: string,
  data: ConfirmedBillsResponse | undefined,
  placeholder: boolean
): Pick<SliceView, 'data' | 'rows'> {
  if (!data || !isByCategory(data) || (placeholder && data.category.id !== id))
    return { data: null, rows: undefined };
  return {
    data,
    rows: {
      categoryName: data.category.name,
      currency: data.household_currency,
      amount: categoryShare,
    },
  };
}

function outsideSlice(
  f: OutsideLimitsFilter,
  data: ConfirmedBillsResponse | undefined,
  placeholder: boolean
): Pick<SliceView, 'data' | 'rows'> {
  if (
    !data ||
    !isOutsideLimits(data) ||
    (placeholder &&
      (data.period_type !== f.period_type ||
        data.start !== limitPeriodStart(f.period_type, f.date)))
  )
    return { data: null, rows: undefined };
  return {
    data,
    rows: {
      categoryName: null,
      currency: data.household_currency,
      amount: outsideShare,
    },
  };
}

function sliceView(
  kind: SliceKind,
  outsideLimits: OutsideLimitsFilter | null,
  { data, rows }: Pick<SliceView, 'data' | 'rows'>,
  q: UseQueryResult<ConfirmedBillsResponse>
): SliceView {
  // Only a category can be missing from the budget.
  const unavailable =
    kind === 'category' &&
    q.isError &&
    q.error instanceof ApiError &&
    q.error.status === 404;
  return {
    kind,
    outsideLimits,
    data,
    unavailable,
    failed: q.isError && !unavailable && data === null,
    stale: q.isPlaceholderData,
    rows,
  };
}

/** The list slice's state, or null when the list is not sliced. */
export function listSlice(
  filters: ConfirmedBillsFilters,
  q: UseQueryResult<ConfirmedBillsResponse>
): SliceView | null {
  // The category wins when both are set.
  if (filters.category_id)
    return sliceView(
      'category',
      null,
      categorySlice(filters.category_id, q.data, q.isPlaceholderData),
      q
    );
  const f = filters.outside_limits;
  if (!f) return null;
  return sliceView(
    'outside_limits',
    f,
    outsideSlice(f, q.data, q.isPlaceholderData),
    q
  );
}

/**
 * What the list shows. A sliced list shows only its own response: never the
 * placeholder rows of another list (it is loading instead), and nothing for a
 * category of another budget.
 */
export function shownList(
  slice: SliceView | null,
  q: UseQueryResult<ConfirmedBillsResponse>
): { data: ConfirmedBillsResponse | undefined; isLoading: boolean } {
  if (!slice) return { data: q.data, isLoading: q.isLoading };
  return {
    data: slice.unavailable ? undefined : (slice.data ?? undefined),
    isLoading: q.isLoading || (slice.data === null && q.isPlaceholderData),
  };
}
