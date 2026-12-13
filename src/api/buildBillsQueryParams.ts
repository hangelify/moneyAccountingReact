import { MAX_LIMIT } from '@/types/pagination';
import type { Currency } from '@/const/currency';
import type { LimitPeriodType } from '@/lib/limitPeriods';

/** A limit period: its type and any date inside it. */
export interface LimitPeriodRef {
  period_type: LimitPeriodType;
  date: string;
}

/**
 * The part of the confirmed bills a link from the limits report opens:
 * a category (by its limit period when set), a group's limit (optionally one
 * category of its lines) or the bills outside every limit of a period.
 */
export type BillsSlice =
  | { kind: 'category'; id: string; period: LimitPeriodRef | null }
  | {
      kind: 'group';
      id: string;
      // A category of the group's lines: its id, or 'none' for lines
      // without one; null for the whole group.
      category: string | null;
      period: LimitPeriodRef;
    }
  | { kind: 'outside_limits'; period: LimitPeriodRef };

export interface ConfirmedBillsFilters {
  date_from: string | null;
  date_to: string | null;
  market_names: string[];
  amount_min: number | null;
  amount_max: number | null;
  currency: Currency | null;
  // Widens the list to duplicates; the API accepts only 'true' or 'false'.
  include_duplicates: boolean;
  // Set only by a link from the limits report; selects the sliced list.
  slice: BillsSlice | null;
}

export type BillsQueryParams = Record<string, string | string[]>;

export function buildBillsQueryParams(
  filters: ConfirmedBillsFilters,
  page: number,
  limit: number
): BillsQueryParams {
  const out: BillsQueryParams = {};

  if (filters.date_from) out.date_from = filters.date_from;
  if (filters.date_to) out.date_to = filters.date_to;

  if (filters.market_names.length > 0) {
    out.market_names = [...filters.market_names];
  }

  const tokens: string[] = [];
  if (filters.amount_min != null) tokens.push(`gt_${filters.amount_min}`);
  if (filters.amount_max != null) tokens.push(`lt_${filters.amount_max}`);
  if (tokens.length > 0) out.amount_range = tokens.join(',');

  if (filters.currency) out.currency = filters.currency;
  if (filters.include_duplicates) out.include_duplicates = 'true';
  if (filters.slice) Object.assign(out, sliceParams(filters.slice));

  const safePage = Math.max(1, Math.floor(page) || 1);
  const safeLimit = Math.min(MAX_LIMIT, Math.max(1, Math.floor(limit) || 1));
  out.page = String(safePage);
  out.limit = String(safeLimit);

  return out;
}

// The URL keys of a slice (see parseBillsSearchParams).
function sliceParams(slice: BillsSlice): Record<string, string> {
  switch (slice.kind) {
    case 'category':
      return {
        category_id: slice.id,
        ...(slice.period && {
          period_type: slice.period.period_type,
          period: slice.period.date,
        }),
      };
    case 'group':
      return {
        group_id: slice.id,
        period_type: slice.period.period_type,
        period: slice.period.date,
        ...(slice.category !== null && { group_category: slice.category }),
      };
    case 'outside_limits':
      return {
        outside_limits: slice.period.period_type,
        period: slice.period.date,
      };
  }
}
