import { addDays } from '@/lib/isoDate';
import {
  limitPeriodEnd,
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
  /** What happens to the old type's balance (HAN-157): it carries over from
   *  the period ending at `start` (seam), or the chain breaks (overlap).
   *  null: no type change, or the version before `start` isn't the one in
   *  force, so the form can't tell. */
  carry:
    | { kind: 'seam'; from: { type: LimitPeriodType; start: string } }
    | { kind: 'break' }
    | null;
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
    return { start, lostPeriods: null, carry: null };
  }
  const oldType = current.period_type;
  const carry = carryAcross(oldType, current.effective_from, start);
  const oldCurrent = limitPeriodStart(oldType, today);
  if (start >= oldCurrent) return { start, lostPeriods: null, carry };
  return {
    start,
    lostPeriods: {
      type: oldType,
      starts: periodStartsBetween(oldType, start, oldCurrent),
    },
    carry,
  };
}

/** The server's chain rule at the seam `start`: the old version's period
 *  containing `start − 1` must end exactly at `start`. */
function carryAcross(
  oldType: LimitPeriodType,
  oldFrom: string,
  start: string
): LimitHint['carry'] {
  const prev = addDays(start, -1);
  if (oldFrom > prev) return null;
  if (limitPeriodEnd(oldType, prev) !== start) return { kind: 'break' };
  return {
    kind: 'seam',
    from: { type: oldType, start: limitPeriodStart(oldType, prev) },
  };
}
