import type { CategoryLimit } from '@/types/categoryLimits';
import type { CategoryResponse } from '@/types/categories';
import { buildLimitHistory, type HistoryEntry } from './limitHistory';

type LimitRowState = 'none' | 'active' | 'ending' | 'archived';

export interface LimitRowModel {
  categoryId: string;
  name: string;
  limit: CategoryLimit | null;
  state: LimitRowState;
  /** The limit is kept in another currency than the budget's. */
  otherCurrency: boolean;
  /** Newest first; empty when history is not loaded. */
  history: HistoryEntry[];
}

const GROUP: Record<LimitRowState, number> = {
  active: 0,
  ending: 0,
  none: 1,
  archived: 2,
};

function stateOf(limit: CategoryLimit | null): LimitRowState {
  if (limit === null) return 'none';
  if (limit.category_archived) return 'archived';
  return limit.effective_to === null ? 'active' : 'ending';
}

/**
 * One row per category of the budget, plus rows for limits of deleted
 * categories that are still in force, plus (when `history` is given) rows for
 * deleted categories known only from their past limits. Limited first, then
 * unlimited, then archived; by name inside each group.
 */
export function buildLimitRows(
  categories: CategoryResponse[],
  limits: CategoryLimit[],
  householdCurrency: string,
  history: CategoryLimit[] = []
): LimitRowModel[] {
  const byCategory = new Map(limits.map((l) => [l.category_id, l]));
  const historyByCategory = buildLimitHistory(history);
  const row = (
    categoryId: string,
    name: string,
    limit: CategoryLimit | null,
    state: LimitRowState = stateOf(limit)
  ): LimitRowModel => ({
    categoryId,
    name,
    limit,
    state,
    otherCurrency: limit !== null && limit.currency !== householdCurrency,
    history: historyByCategory.get(categoryId) ?? [],
  });
  const known = new Set(categories.map((c) => c.id));

  const latestName = new Map<string, { from: string; name: string }>();
  for (const v of history) {
    const seen = latestName.get(v.category_id);
    if (!seen || v.effective_from > seen.from) {
      latestName.set(v.category_id, {
        from: v.effective_from,
        name: v.category_name,
      });
    }
  }

  const rows = [
    ...categories.map((c) => row(c.id, c.name, byCategory.get(c.id) ?? null)),
    ...limits
      .filter((l) => !known.has(l.category_id))
      .map((l) =>
        row(l.category_id, l.category_name, { ...l, category_archived: true })
      ),
    ...[...latestName]
      .filter(([id]) => !known.has(id) && !byCategory.has(id))
      .map(([id, { name }]) => row(id, name, null, 'archived')),
  ];
  return rows.sort(
    (a, b) =>
      GROUP[a.state] - GROUP[b.state] ||
      a.name.localeCompare(b.name, undefined, { sensitivity: 'base' })
  );
}
