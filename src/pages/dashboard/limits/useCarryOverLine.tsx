import type { ReactElement } from 'react';
import { useTranslation } from 'react-i18next';
import { useSetCarryOver } from '@/hooks/useCategoryLimits';
import {
  formatPeriod,
  periodTiming,
  todayUtcIsoDate,
} from '@/lib/limitPeriods';
import type { LimitReport } from '@/types/limitReport';
import { CarryOverLine } from './CarryOverLine';
import type { ReportLimitRow } from './reportRows';

/** Builds the carry-over line (with its mutation) for a report's rows;
 *  null in future periods, which the server refuses to mark. The next period
 *  comes from the server (`carries_to`) and may be of another type. */
export function useCarryOverLine(
  report: LimitReport,
  hid: string
): (c: ReportLimitRow) => ReactElement | null {
  const { i18n } = useTranslation('limits');
  const carry = useSetCarryOver(hid);
  const type = report.period_type;
  const timing = periodTiming(type, report.start, todayUtcIsoDate()).kind;

  return (c) => {
    if (timing === 'future') return null;
    const next = c.carries_to;
    const nextLabel =
      next === null
        ? null
        : formatPeriod(next.period_type, next.period_start, i18n.language);
    return (
      <CarryOverLine
        categoryName={c.target.name}
        remaining={c.remaining}
        carryOver={c.carry_over}
        timing={timing}
        nextLabel={nextLabel}
        currency={report.currency}
        pending={
          carry.isPending &&
          carry.variables.target.type === c.target.type &&
          carry.variables.target.id === c.target.id
        }
        onToggle={(carryOver) => {
          // CarryOverLine offers no toggle without a next period.
          if (nextLabel === null) return;
          carry.mutate({
            target: { type: c.target.type, id: c.target.id },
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
