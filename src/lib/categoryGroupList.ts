import type {
  CategoryGroup,
  CategoryGroupList,
  SavedCategoryGroup,
} from '@/types/categoryGroups';

/** The list after creating or renaming a group. */
export function withSavedGroup(
  list: CategoryGroupList,
  saved: SavedCategoryGroup
): CategoryGroupList {
  const known = list.groups.some((g) => g.id === saved.id);
  return {
    ...list,
    groups: known
      ? list.groups.map((g) =>
          g.id === saved.id ? { ...g, name: saved.name } : g
        )
      : [...list.groups, { ...saved, categories: [] }],
  };
}

/** The list after deleting a group: its categories are in no group. */
export function withoutGroup(
  list: CategoryGroupList,
  id: string
): CategoryGroupList {
  const freed = list.groups.find((g) => g.id === id)?.categories ?? [];
  return {
    groups: list.groups.filter((g) => g.id !== id),
    ungrouped: [...list.ungrouped, ...freed].sort((a, b) =>
      a.name.localeCompare(b.name)
    ),
  };
}

/** The list with these positions, sorted as the server does. */
export function withPositions(
  list: CategoryGroupList,
  positions: ReadonlyMap<string, number>
): CategoryGroupList {
  const place = (g: CategoryGroup): number =>
    positions.get(g.id) ?? g.sort_order;
  return {
    ...list,
    groups: list.groups
      .map((g) => ({ ...g, sort_order: place(g) }))
      .sort(
        (a, b) => a.sort_order - b.sort_order || a.name.localeCompare(b.name)
      ),
  };
}
