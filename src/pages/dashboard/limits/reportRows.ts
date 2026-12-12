import type { LimitTarget } from '@/types/categoryLimits';
import type {
  LimitReport,
  LimitReportGroupCategory,
  LimitReportLimit,
} from '@/types/limitReport';
import { sortReportRows } from './limitLevel';

/** A row of the limits report: a category's limit or a group's. */
export interface ReportLimitRow extends LimitReportLimit {
  target: LimitTarget;
  archived: boolean;
  /** A group's spending by category; null for a category. */
  breakdown: LimitReportGroupCategory[] | null;
}

/** The report's categories and groups as one list, most urgent first. */
export function toReportRows(report: LimitReport): ReportLimitRow[] {
  const categories = report.categories.map(
    (c): ReportLimitRow => ({
      ...limitOf(c),
      // Built here: servers older than HAN-197 send no target.
      target: { type: 'category', id: c.category_id, name: c.category_name },
      archived: c.category_archived,
      breakdown: null,
    })
  );
  // A server older than the front sends no groups.
  const groups = (report.groups ?? []).map(
    (g): ReportLimitRow => ({
      ...limitOf(g),
      target: g.target,
      archived: false,
      breakdown: g.categories,
    })
  );
  return sortReportRows([...categories, ...groups]);
}

function limitOf(r: LimitReportLimit): LimitReportLimit {
  return {
    limit_id: r.limit_id,
    limit_amount: r.limit_amount,
    limit_currency: r.limit_currency,
    base_limit: r.base_limit,
    carried_in: r.carried_in,
    limit: r.limit,
    spent: r.spent,
    remaining: r.remaining,
    percent: r.percent,
    carry_over: r.carry_over,
    carry_incomplete: r.carry_incomplete,
    unconverted_lines: r.unconverted_lines,
    carries_to: r.carries_to,
    carried_from: r.carried_from,
  };
}
