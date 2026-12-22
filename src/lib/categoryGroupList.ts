import type {
  CategoryGroup,
  CategoryGroupList,
  CategoryRef,
  SavedCategoryGroup,
} from '@/types/categoryGroups';

const byName = (a: CategoryRef, b: CategoryRef): number =>
  a.name.localeCompare(b.name);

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
    ungrouped: [...list.ungrouped, ...freed].sort(byName),
  };
}

/** The list with the category in group `to` (null = in no group); unchanged
 *  when that group isn't in it. */
export function withMovedCategory(
  list: CategoryGroupList,
  category: CategoryRef,
  to: string | null
): CategoryGroupList {
  if (to !== null && !list.groups.some((g) => g.id === to)) return list;
  const place = (here: CategoryRef[], isTarget: boolean): CategoryRef[] => {
    const others = here.filter((c) => c.id !== category.id);
    return isTarget ? [...others, category].sort(byName) : others;
  };
  return {
    groups: list.groups.map((g) => ({
      ...g,
      categories: place(g.categories, g.id === to),
    })),
    ungrouped: place(list.ungrouped, to === null),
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
