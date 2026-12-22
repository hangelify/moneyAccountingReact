import type { LimitTarget, SpendingLimit } from '@/types/categoryLimits';

/** What a limit applies to: its category, or the group the server names. */
export function targetOf(limit: SpendingLimit): LimitTarget {
  if (limit.category_id === null) return limit.target;
  return { type: 'category', id: limit.category_id, name: limit.category_name };
}

/** Key of a target; a category and a group may share an id string. */
export function targetKey(t: Pick<LimitTarget, 'type' | 'id'>): string {
  return `${t.type}:${t.id}`;
}
