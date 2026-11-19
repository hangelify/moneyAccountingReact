import type {
  LimitReportCategory,
  LimitReportFigures,
} from '@/types/limitReport';

export type LimitLevel = 'ok' | 'warning' | 'over' | 'unknown';

const WARNING_PERCENT = 80;

export function limitLevel(f: LimitReportFigures): LimitLevel {
  if (f.limit === null) return 'unknown';
  if (f.remaining !== null && f.remaining < 0) return 'over';
  if (f.limit <= 0) return 'warning';
  if (f.percent !== null && f.percent >= WARNING_PERCENT) return 'warning';
  return 'ok';
}

/** Progress bar fill, 0-100; null when there is no limit to compare against. */
export function barPercent(f: LimitReportFigures): number | null {
  const level = limitLevel(f);
  if (level === 'unknown') return null;
  if (level === 'over' || (f.limit !== null && f.limit <= 0)) return 100;
  return Math.min(100, Math.max(0, f.percent ?? 0));
}

/** Over-limit rows first, then by percent descending (null last); stable for ties. */
export function sortReportCategories(
  cs: LimitReportCategory[]
): LimitReportCategory[] {
  return [...cs].sort((a, b) => {
    const overA = limitLevel(a) === 'over' ? 0 : 1;
    const overB = limitLevel(b) === 'over' ? 0 : 1;
    if (overA !== overB) return overA - overB;
    if (a.percent === b.percent) return 0;
    if (a.percent === null) return 1;
    if (b.percent === null) return -1;
    return b.percent - a.percent;
  });
}
