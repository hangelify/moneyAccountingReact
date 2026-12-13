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
  // Sent when the list was asked for a limit period (HAN-198).
  period_type?: LimitPeriodType;
  start?: string;
  end?: string;
};

// A row of a group's list: group_amount is the bill's share in the group's
// limit (in one category of it, when filtered), null when it has no rate.
export type BillByGroupItem = BillResponseDto & {
  group_amount: number | null;
};

export type BillsByGroupResponse = Paginated<BillByGroupItem> & {
  group: { id: string; name: string };
  // The filtered category; null for the whole group and for 'none'.
  category: { id: string; name: string; archived: boolean } | null;
  period_type: LimitPeriodType;
  start: string;
  end: string;
  group_total: number;
  household_currency: Currency;
  unconverted_lines: number;
};

// A row of the outside-limits list: other_amount is the bill's share outside
// the category limits, null when the bill has no rate.
export type BillOutsideLimitsItem = BillResponseDto & {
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
  | BillsByGroupResponse
  | BillsOutsideLimitsResponse;

export function isByCategory(
  data: ConfirmedBillsResponse
): data is BillsByCategoryResponse {
  return 'category_total' in data;
}

export function isByGroup(
  data: ConfirmedBillsResponse
): data is BillsByGroupResponse {
  return 'group_total' in data;
}

export function isOutsideLimits(
  data: ConfirmedBillsResponse
): data is BillsOutsideLimitsResponse {
  return 'other_total' in data;
}
