import type { ReactElement } from 'react';
import { useTranslation } from 'react-i18next';
import { useSetCarryOver } from '@/hooks/useCategoryLimits';
import {
  formatPeriod,
  periodTiming,
  shiftLimitPeriod,
  todayUtcIsoDate,
} from '@/lib/limitPeriods';
import type { CategoryLimit } from '@/types/categoryLimits';
import type { LimitReport, LimitReportCategory } from '@/types/limitReport';
import { CarryOverLine } from './CarryOverLine';

/** Builds the carry-over line (with its mutation) for a report's categories;
 *  null in future periods, which the server refuses to mark. */
export function useCarryOverLine(
  report: LimitReport,
  hid: string,
  /** Limits in force today; undefined while loading or after an error. */
  limits: CategoryLimit[] | undefined
): (c: LimitReportCategory) => ReactElement | null {
  const { i18n } = useTranslation('limits');
  const carry = useSetCarryOver(hid);
  const type = report.period_type;
  const timing = periodTiming(type, report.start, todayUtcIsoDate()).kind;
  const nextLabel = formatPeriod(
    type,
    shiftLimitPeriod(type, report.start, 1),
    i18n.language
  );

  return (c) => {
    if (timing === 'future') return null;
    // DELETE marks the current period; the list tells it ends with it.
    const removed =
      timing === 'current' &&
      limits?.some(
        (l) => l.category_id === c.category_id && l.effective_to === report.end
      ) === true;
    return (
      <CarryOverLine
        categoryName={c.category_name}
        remaining={c.remaining}
        carryOver={c.carry_over}
        timing={timing}
        nextLabel={nextLabel}
        currency={report.currency}
        removed={removed}
        pending={
          carry.isPending && carry.variables.categoryId === c.category_id
        }
        onToggle={(carryOver) => {
          carry.mutate({
            categoryId: c.category_id,
            body: {
              period_type: type,
              period_start: report.start,
              carry_over: carryOver,
            },
            nextLabel,
            currency: report.currency,
          });
        }}
      />
    );
  };
}
