import type { Currency } from '@/const/currency';
import type { BillResponseDto } from '@/types/bills';
import type { LimitPeriodType } from '@/lib/limitPeriods';
import type { Paginated } from '@/types/pagination';

// A row of the by-category list: category_amount is the category's share in
// the household currency, null when the bill has no rate.
export type BillByCategoryItem = BillResponseDto & {
  category_amount: number | null;
};

export type BillsByCategoryResponse = Paginated<BillByCategoryItem> & {
  category: { id: string; name: string; archived: boolean };
  category_total: number;
  household_currency: Currency;
  unconverted_lines: number;
};

// A row of the outside-limits list: other_amount is the bill's share outside
// the category limits, null when the bill has no rate.
type BillOutsideLimitsItem = BillResponseDto & {
  other_amount: number | null;
};

export type BillsOutsideLimitsResponse = Paginated<BillOutsideLimitsItem> & {
  period_type: LimitPeriodType;
  start: string;
  end: string;
  other_total: number;
  household_currency: Currency;
  unconverted_lines: number;
};

export type ConfirmedBillsResponse =
  | Paginated<BillResponseDto>
  | BillsByCategoryResponse
  | BillsOutsideLimitsResponse;

export function isByCategory(
  data: ConfirmedBillsResponse
): data is BillsByCategoryResponse {
  return 'category_total' in data;
}

export function isOutsideLimits(
  data: ConfirmedBillsResponse
): data is BillsOutsideLimitsResponse {
  return 'other_total' in data;
}

/** The bill's share of the filtered category, null outside that list. */
export function categoryAmount(
  bill: BillResponseDto | BillByCategoryItem
): number | null {
  return 'category_amount' in bill ? bill.category_amount : null;
}

/** The category a by-category list is filtered to, for its rows. */
export interface ListCategory {
  name: string;
  currency: Currency;
}
