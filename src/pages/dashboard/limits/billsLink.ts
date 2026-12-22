import { addDays } from '@/lib/isoDate';
import type { LimitPeriodType } from '@/lib/limitPeriods';
import type { LimitReport } from '@/types/limitReport';

type ReportPeriod = Pick<LimitReport, 'period_type' | 'start' | 'end'>;

// The list's URL: the slice's keys, then the period's dates. The report's
// `end` is exclusive and the list's `date_to` inclusive.
function billsLink(
  slice: Record<string, string>,
  start: string,
  end: string
): string {
  const sp = new URLSearchParams({
    ...slice,
    date_from: start,
    date_to: addDays(end, -1),
  });
  return `/bills/confirmed?${sp.toString()}`;
}

/** The confirmed bills counting against a category's limit over a report
 *  period: the list's total matches the report's spent. Duplicates stay
 *  out. */
export function billsLinkForCategory(
  categoryId: string,
  report: ReportPeriod
): string {
  return billsLink(
    {
      category_id: categoryId,
      period_type: report.period_type,
      period: report.start,
    },
    report.start,
    report.end
  );
}

/** The confirmed bills counting against a group's limit over a report
 *  period; with `category`, those of one category of its lines ('none':
 *  lines without a category). */
export function billsLinkForGroup(
  groupId: string,
  report: ReportPeriod,
  category?: string
): string {
  return billsLink(
    {
      group_id: groupId,
      period_type: report.period_type,
      period: report.start,
      ...(category !== undefined && { group_category: category }),
    },
    report.start,
    report.end
  );
}

/** The confirmed bills outside any limit of the report's period type. The
 *  `period` param tells the list which period's limits to exclude. */
export function billsLinkForOutsideLimits(
  periodType: LimitPeriodType,
  start: string,
  end: string
): string {
  return billsLink({ outside_limits: periodType, period: start }, start, end);
}
