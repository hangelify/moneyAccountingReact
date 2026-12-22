import { addDays } from '@/lib/isoDate';
import {
  limitPeriodEnd,
  limitPeriodStart,
  periodStartsBetween,
  shiftLimitPeriod,
  type LimitPeriodType,
} from '@/lib/limitPeriods';
import type { SpendingLimit } from '@/types/categoryLimits';

export interface LimitHint {
  /** First day the new limit applies (the server writes the same). */
  start: string;
  /** Past periods of the old type that had a limit and lose it, if any: runs
   *  of period starts, apart where there was no limit in between. */
  lostPeriods: { type: LimitPeriodType; runs: string[][] } | null;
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
 * limit in force changes type, which past periods of the old type lose the
 * limit they had. `past`: the target's versions from history, if loaded; the
 * server rewrites them too.
 */
export function limitHint(
  newType: LimitPeriodType,
  current: SpendingLimit | null,
  today: string,
  past: SpendingLimit[] = []
): LimitHint {
  const start = limitPeriodStart(newType, today);
  // No limit or the same type: nothing is lost. An ending limit counts too —
  // the server rewrites every version from `start` on.
  if (current === null || current.period_type === newType) {
    return { start, lostPeriods: null, carry: null };
  }
  const oldType = current.period_type;
  return {
    start,
    lostPeriods: lostPeriods(oldType, start, today, [...past, current]),
    carry: carryAcross(oldType, current.effective_from, start),
  };
}

/** The periods of `type` from `start` up to today's, without it (the user is
 *  changing that one), that a version of the same type covered. */
function lostPeriods(
  type: LimitPeriodType,
  start: string,
  today: string,
  versions: SpendingLimit[]
): LimitHint['lostPeriods'] {
  const before = addDays(limitPeriodStart(type, today), -1);
  const covered = periodStartsBetween(type, start, before).filter((p) =>
    versions.some(
      (v) =>
        v.period_type === type &&
        v.effective_from <= p &&
        (v.effective_to === null || v.effective_to > p)
    )
  );
  const runs: string[][] = [];
  let next: string | null = null;
  for (const p of covered) {
    if (p === next) runs[runs.length - 1]?.push(p);
    else runs.push([p]);
    next = shiftLimitPeriod(type, p, 1);
  }
  return runs.length > 0 ? { type, runs } : null;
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
