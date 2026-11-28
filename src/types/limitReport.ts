import type { LimitPeriodType } from '@/lib/limitPeriods';
import type { UnconvertedBucket } from '@/types/dashboard';

/** Limit-versus-spent numbers shared by a category row. */
export interface LimitReportFigures {
  limit: number | null;
  spent: number;
  remaining: number | null;
  percent: number | null;
  carried_in: number;
}

export interface LimitReportCategory extends LimitReportFigures {
  category_id: string;
  category_name: string;
  category_archived: boolean;
  limit_id: string;
  /** The limit version's amount, in `limit_currency`. */
  limit_amount: number;
  limit_currency: string;
  /** In the budget currency; null when there is no rate. */
  base_limit: number | null;
  carry_over: boolean;
  carry_incomplete: boolean;
  /** > 0: the spent figure is incomplete. */
  unconverted_lines: number;
}

interface LimitReportTotal {
  base_limit: number;
  carried_in: number;
  limit: number;
  spent: number;
  remaining: number;
  percent: number | null;
}

export interface LimitReport {
  period_type: LimitPeriodType;
  /** YYYY-MM-DD. */
  start: string;
  /** First day of the next period (half-open). */
  end: string;
  currency: string;
  categories: LimitReportCategory[];
  total: LimitReportTotal;
  other_spent: number;
  unconverted: UnconvertedBucket[];
}

export interface LimitReportParams {
  type: LimitPeriodType;
  /** A period start (YYYY-MM-DD). */
  date: string;
}

/** Body of `PUT /category-limits/:categoryId/carry-over`. */
export interface CarryOverRequest {
  period_type: LimitPeriodType;
  /** First day of the period to mark (YYYY-MM-DD). */
  period_start: string;
  /** false: the period's balance does not carry over to the next one. */
  carry_over: boolean;
}
