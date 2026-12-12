import { targetKey, targetOf } from '@/lib/limitTarget';
import type { CategoryGroupList } from '@/types/categoryGroups';
import type {
  CategoryLimit,
  GroupLimit,
  LimitTarget,
  SpendingLimit,
} from '@/types/categoryLimits';
import { buildLimitHistory, type HistoryEntry } from './limitHistory';

type LimitRowState = 'none' | 'active' | 'ending' | 'archived';

/** The rule "a limit on a group or on its categories", seen from one row. */
export type RuleHint =
  /** On a category: its group has a limit, maybe a removed one. */
  | { kind: 'group'; name: string; until: string | null }
  /** On a group: these of its categories have limits. */
  | { kind: 'categories'; names: string[] };

export interface LimitRowModel {
  target: LimitTarget;
  limit: SpendingLimit | null;
  state: LimitRowState;
  /** The limit is kept in another currency than the budget's. */
  otherCurrency: boolean;
  /** Newest first; empty when history is not loaded. */
  history: HistoryEntry[];
  /** Why a limit here would be in the way of another one. */
  ruleHint: RuleHint | null;
}

export type LimitSection =
  | { kind: 'group'; group: LimitRowModel; rows: LimitRowModel[] }
  | { kind: 'ungrouped'; rows: LimitRowModel[] }
  | { kind: 'deleted'; rows: LimitRowModel[] };

const ORDER: Record<LimitRowState, number> = {
  active: 0,
  ending: 0,
  none: 1,
  archived: 2,
};

function stateOf(limit: SpendingLimit | null): LimitRowState {
  if (limit === null) return 'none';
  if (limit.category_archived) return 'archived';
  return limit.effective_to === null ? 'active' : 'ending';
}

const byName = (a: string, b: string): number =>
  a.localeCompare(b, undefined, { sensitivity: 'base' });

const byStateAndName = (a: LimitRowModel, b: LimitRowModel): number =>
  ORDER[a.state] - ORDER[b.state] || byName(a.target.name, b.target.name);

/** The name of each category known only from past limits: its latest one. */
function latestNames(history: SpendingLimit[]): Map<string, string> {
  const latest = new Map<string, { from: string; name: string }>();
  for (const v of history) {
    if (v.category_id === null) continue;
    const seen = latest.get(v.category_id);
    if (!seen || v.effective_from > seen.from) {
      latest.set(v.category_id, {
        from: v.effective_from,
        name: v.category_name,
      });
    }
  }
  return new Map([...latest].map(([id, { name }]) => [id, name]));
}

type RowBuilder = (
  target: LimitTarget,
  limit: SpendingLimit | null,
  state?: LimitRowState
) => LimitRowModel;

/** Rows of the categories that are in no group and not ungrouped: deleted
 *  ones with a limit in force, or known only from past limits. */
function deletedRows(
  groups: CategoryGroupList,
  limits: SpendingLimit[],
  history: SpendingLimit[],
  row: RowBuilder
): LimitRowModel[] {
  const known = new Set([
    ...groups.groups.flatMap((g) => g.categories.map((c) => c.id)),
    ...groups.ungrouped.map((c) => c.id),
  ]);
  const current = limits.filter(
    (l): l is CategoryLimit => l.category_id !== null
  );
  const withLimit = new Set(current.map((l) => l.category_id));
  return [
    ...current
      .filter((l) => !known.has(l.category_id))
      .map((l) =>
        row(targetOf(l), { ...l, category_archived: true }, 'archived')
      ),
    ...[...latestNames(history)]
      .filter(([id]) => !known.has(id) && !withLimit.has(id))
      .map(([id, name]) =>
        row({ type: 'category', id, name }, null, 'archived')
      ),
  ].sort(byStateAndName);
}

/** A group's section, its rows hinting at the limits that would be in the
 *  way: the group's on its categories, theirs on the group. */
function withRuleHints(
  group: LimitRowModel,
  rows: LimitRowModel[]
): LimitSection {
  const { limit } = group;
  const names = rows.filter((r) => r.limit !== null).map((r) => r.target.name);
  return {
    kind: 'group',
    group: {
      ...group,
      ruleHint: names.length > 0 ? { kind: 'categories', names } : null,
    },
    rows:
      limit === null
        ? rows
        : rows.map((r) => ({
            ...r,
            ruleHint: {
              kind: 'group',
              name: group.target.name,
              until: limit.effective_to,
            },
          })),
  };
}

/**
 * The page's list: each group (its row, then its categories), the categories
 * in no group, and the deleted categories that still have a limit, current
 * or past. Limited first, then unlimited; by name inside each.
 */
export function buildLimitSections(
  groups: CategoryGroupList,
  limits: SpendingLimit[],
  householdCurrency: string,
  history: SpendingLimit[] = []
): LimitSection[] {
  const byTarget = new Map(limits.map((l) => [targetKey(targetOf(l)), l]));
  const historyByTarget = buildLimitHistory(history);
  const row = (
    target: LimitTarget,
    limit: SpendingLimit | null,
    state: LimitRowState = stateOf(limit)
  ): LimitRowModel => ({
    target,
    limit,
    state,
    otherCurrency: limit !== null && limit.currency !== householdCurrency,
    history: historyByTarget.get(targetKey(target)) ?? [],
    ruleHint: null,
  });
  const categoryRow = ({
    id,
    name,
  }: {
    id: string;
    name: string;
  }): LimitRowModel => {
    const target: LimitTarget = { type: 'category', id, name };
    return row(target, byTarget.get(targetKey(target)) ?? null);
  };
  const groupRow = (id: string, name: string): LimitRowModel => {
    const target: LimitTarget = { type: 'group', id, name };
    return row(target, byTarget.get(targetKey(target)) ?? null);
  };

  const sections: LimitSection[] = groups.groups.map((g) =>
    withRuleHints(
      groupRow(g.id, g.name),
      g.categories.map(categoryRow).sort(byStateAndName)
    )
  );

  const knownGroups = new Set(groups.groups.map((g) => g.id));
  const strangers = limits.filter(
    (l): l is GroupLimit =>
      l.category_id === null && !knownGroups.has(l.target.id)
  );
  sections.push(
    ...strangers
      .map(
        (l): LimitSection => ({
          kind: 'group',
          group: groupRow(l.target.id, l.target.name),
          rows: [],
        })
      )
      .sort((a, b) =>
        byName(
          a.kind === 'group' ? a.group.target.name : '',
          b.kind === 'group' ? b.group.target.name : ''
        )
      )
  );

  if (groups.ungrouped.length > 0) {
    sections.push({
      kind: 'ungrouped',
      rows: groups.ungrouped.map(categoryRow).sort(byStateAndName),
    });
  }

  const deleted = deletedRows(groups, limits, history, row);
  if (deleted.length > 0) sections.push({ kind: 'deleted', rows: deleted });
  return sections;
}
