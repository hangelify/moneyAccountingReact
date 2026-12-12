import { addDays } from '@/lib/isoDate';
import { targetKey, targetOf } from '@/lib/limitTarget';
import type { SpendingLimit } from '@/types/categoryLimits';

export type HistoryEntry =
  | {
      kind: 'version';
      from: string;
      lastMonth: string | null;
      limit: SpendingLimit;
    }
  | { kind: 'gap'; from: string; lastMonth: string };

/** The month (`YYYY-MM-01`) before a first-of-month date. */
function monthBefore(firstOfMonth: string): string {
  return `${addDays(firstOfMonth, -1).slice(0, 8)}01`;
}

/** Per target (`targetKey`), newest first. `from`/`lastMonth` are `YYYY-MM-01`. */
export function buildLimitHistory(
  versions: SpendingLimit[]
): Map<string, HistoryEntry[]> {
  const byTarget = new Map<string, SpendingLimit[]>();
  for (const v of versions) {
    const key = targetKey(targetOf(v));
    const list = byTarget.get(key);
    if (list) list.push(v);
    else byTarget.set(key, [v]);
  }

  const result = new Map<string, HistoryEntry[]>();
  for (const [key, list] of byTarget) {
    const sorted = [...list].sort((a, b) =>
      a.effective_from.localeCompare(b.effective_from)
    );
    const entries: HistoryEntry[] = [];
    let prevTo: string | null = null;
    for (const limit of sorted) {
      if (prevTo !== null && prevTo < limit.effective_from) {
        entries.push({
          kind: 'gap',
          from: prevTo,
          lastMonth: monthBefore(limit.effective_from),
        });
      }
      prevTo = limit.effective_to;
      entries.push({
        kind: 'version',
        from: limit.effective_from,
        lastMonth:
          limit.effective_to === null ? null : monthBefore(limit.effective_to),
        limit,
      });
    }
    entries.reverse();
    result.set(key, entries);
  }
  return result;
}

function format(
  month: string,
  lang: string,
  opts: Intl.DateTimeFormatOptions
): string {
  return new Intl.DateTimeFormat(lang, { ...opts, timeZone: 'UTC' }).format(
    new Date(`${month}T00:00:00Z`)
  );
}

/** "Nov 2026". */
export function monthLabel(month: string, lang: string): string {
  return format(month, lang, { month: 'short', year: 'numeric' });
}

/** "Nov 2026" | "Sep–Oct 2026" | "Nov 2026 – Feb 2027". */
export function monthRange(
  from: string,
  lastMonth: string,
  lang: string
): string {
  if (from === lastMonth) return monthLabel(from, lang);
  if (from.slice(0, 4) === lastMonth.slice(0, 4)) {
    return `${format(from, lang, { month: 'short' })}–${monthLabel(lastMonth, lang)}`;
  }
  return `${monthLabel(from, lang)} – ${monthLabel(lastMonth, lang)}`;
}
