import { parseIsoDate } from '@/lib/isoDate';
import { LIMIT_PERIOD_TYPES, type LimitPeriodType } from '@/lib/limitPeriods';
import type { CategoryLimit } from '@/types/categoryLimits';

export interface ParsedLimitSearch {
  type: LimitPeriodType | null;
  date: string | null;
  /** The URL held params that were rejected; the caller rewrites it. */
  invalid: boolean;
}

function isLimitPeriodType(v: string): v is LimitPeriodType {
  return (LIMIT_PERIOD_TYPES as readonly string[]).includes(v);
}

export function parseLimitReportSearchParams(
  sp: URLSearchParams
): ParsedLimitSearch {
  const rawType = sp.get('type');
  const rawDate = sp.get('date');
  const type = rawType !== null && isLimitPeriodType(rawType) ? rawType : null;
  const date = parseIsoDate(rawDate);
  return {
    type,
    date,
    invalid:
      (rawType !== null && type === null) ||
      (rawDate !== null && date === null),
  };
}

export function toLimitReportSearchParams(p: {
  type: LimitPeriodType | null;
  date: string | null;
}): URLSearchParams {
  const sp = new URLSearchParams();
  if (p.type) sp.set('type', p.type);
  if (p.date) sp.set('date', p.date);
  return sp;
}

/** The first period type (in canonical order) that has any limit. */
export function defaultLimitType(limits: CategoryLimit[]): LimitPeriodType {
  return (
    LIMIT_PERIOD_TYPES.find((t) => limits.some((l) => l.period_type === t)) ??
    'MONTHLY'
  );
}
