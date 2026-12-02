import { MAX_LIMIT } from '@/types/pagination';
import type { Currency } from '@/const/currency';
import type { LimitPeriodType } from '@/lib/limitPeriods';

// Bills outside every limit of a period; sent as outside_limits + period.
export interface OutsideLimitsFilter {
  period_type: LimitPeriodType;
  date: string;
}

export interface ConfirmedBillsFilters {
  date_from: string | null;
  date_to: string | null;
  market_names: string[];
  amount_min: number | null;
  amount_max: number | null;
  currency: Currency | null;
  // Widens the list to duplicates; the API accepts only 'true' or 'false'.
  include_duplicates: boolean;
  // Set only by a link from the limits report; selects the by-category list.
  category_id: string | null;
  // Set only by a link from the limits report; the parser drops it when
  // category_id is also present.
  outside_limits: OutsideLimitsFilter | null;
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
  if (filters.category_id) out.category_id = filters.category_id;
  if (filters.outside_limits) {
    out.outside_limits = filters.outside_limits.period_type;
    out.period = filters.outside_limits.date;
  }

  const safePage = Math.max(1, Math.floor(page) || 1);
  const safeLimit = Math.min(MAX_LIMIT, Math.max(1, Math.floor(limit) || 1));
  out.page = String(safePage);
  out.limit = String(safeLimit);

  return out;
}
