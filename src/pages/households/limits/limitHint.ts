import {
  limitPeriodStart,
  periodStartsBetween,
  type LimitPeriodType,
} from '@/lib/limitPeriods';
import type { CategoryLimit } from '@/types/categoryLimits';

export interface LimitHint {
  /** First day the new limit applies (the server writes the same). */
  start: string;
  /** Periods of the old type that are left without a limit, if any. */
  lostPeriods: { type: LimitPeriodType; starts: string[] } | null;
}

/**
 * What saving `newType` today does: from which period it applies and, when a
 * limit in force changes type and the new period starts earlier than the old
 * one's current period, which periods of the old type end up without a limit.
 */
export function limitHint(
  newType: LimitPeriodType,
  current: CategoryLimit | null,
  today: string
): LimitHint {
  const start = limitPeriodStart(newType, today);
  // No limit or the same type: nothing is lost. An ending limit counts too —
  // the server rewrites every version from `start` on.
  if (current === null || current.period_type === newType) {
    return { start, lostPeriods: null };
  }
  const oldType = current.period_type;
  const oldCurrent = limitPeriodStart(oldType, today);
  if (start >= oldCurrent) return { start, lostPeriods: null };
  return {
    start,
    lostPeriods: {
      type: oldType,
      starts: periodStartsBetween(oldType, start, oldCurrent),
    },
  };
}
