import type { UseQueryResult } from '@tanstack/react-query';
import { ApiError } from '@/auth/apiError';
import type {
  BillsSlice,
  ConfirmedBillsFilters,
  LimitPeriodRef,
} from '@/api/buildBillsQueryParams';
import type { Currency } from '@/const/currency';
import { limitPeriodStart } from '@/lib/limitPeriods';
import type { BillResponseDto } from '@/types/bills';
import {
  isByCategory,
  isByGroup,
  isOutsideLimits,
  type BillByCategoryItem,
  type BillByGroupItem,
  type BillOutsideLimitsItem,
  type BillsByCategoryResponse,
  type BillsByGroupResponse,
  type BillsOutsideLimitsResponse,
  type ConfirmedBillsResponse,
} from '@/types/billsSlice';

/** What each row of a sliced list needs for its "of which" line. */
export interface SliceRows {
  // The share's name: a category or a group; null on the outside-limits
  // list and for a group's lines without a category.
  categoryName: string | null;
  // The share is of a group's lines without a category.
  noCategory: boolean;
  currency: Currency;
  // The bill's share of the slice, null when the bill has no rate.
  amount: (bill: BillResponseDto) => number | null;
}

export interface SliceView {
  // The slice from the URL.
  slice: BillsSlice;
  // The response for this very slice; null while another one is shown.
  data:
    | BillsByCategoryResponse
    | BillsByGroupResponse
    | BillsOutsideLimitsResponse
    | null;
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

function groupShare(bill: BillResponseDto | BillByGroupItem): number | null {
  return 'group_amount' in bill ? bill.group_amount : null;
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
      noCategory: false,
      currency: data.household_currency,
      amount: categoryShare,
    },
  };
}

// A group's placeholder is kept only for the same category of the same
// group and period: the whole group and its lines without a category both
// answer with category null, so neither can be told from the other.
function groupSlice(
  slice: Extract<BillsSlice, { kind: 'group' }>,
  data: ConfirmedBillsResponse | undefined,
  placeholder: boolean
): Pick<SliceView, 'data' | 'rows'> {
  if (
    !data ||
    !isByGroup(data) ||
    (placeholder &&
      (data.group.id !== slice.id ||
        data.start !==
          limitPeriodStart(slice.period.period_type, slice.period.date) ||
        slice.category === null ||
        slice.category !== data.category?.id))
  )
    return { data: null, rows: undefined };
  const none = slice.category === 'none';
  return {
    data,
    rows: {
      categoryName: none ? null : (data.category?.name ?? data.group.name),
      noCategory: none,
      currency: data.household_currency,
      amount: groupShare,
    },
  };
}

function outsideSlice(
  f: LimitPeriodRef,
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
      noCategory: false,
      currency: data.household_currency,
      amount: outsideShare,
    },
  };
}

function sliceView(
  slice: BillsSlice,
  { data, rows }: Pick<SliceView, 'data' | 'rows'>,
  q: UseQueryResult<ConfirmedBillsResponse>
): SliceView {
  // A category or a group can be missing from the budget.
  const unavailable =
    slice.kind !== 'outside_limits' &&
    q.isError &&
    q.error instanceof ApiError &&
    q.error.status === 404;
  return {
    slice,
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
  const { slice } = filters;
  if (!slice) return null;
  switch (slice.kind) {
    case 'category':
      return sliceView(
        slice,
        categorySlice(slice.id, q.data, q.isPlaceholderData),
        q
      );
    case 'group':
      return sliceView(
        slice,
        groupSlice(slice, q.data, q.isPlaceholderData),
        q
      );
    case 'outside_limits':
      return sliceView(
        slice,
        outsideSlice(slice.period, q.data, q.isPlaceholderData),
        q
      );
  }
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
