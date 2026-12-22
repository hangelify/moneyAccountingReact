import type { CategoryGroup } from '@/types/categoryGroups';

/** The list with the group at `index` moved up (-1) or down (1) by one. */
export function moveGroup(
  groups: CategoryGroup[],
  index: number,
  by: -1 | 1
): CategoryGroup[] {
  const next = [...groups];
  next.splice(index + by, 0, ...next.splice(index, 1));
  return next;
}

/** The groups whose `sort_order` is not their place in the list, with that
 *  place. Equal positions and gaps are fixed on the way. */
export function orderChanges(
  groups: CategoryGroup[]
): { id: string; sort_order: number }[] {
  return groups
    .map((group, place) => ({ group, place }))
    .filter(({ group, place }) => group.sort_order !== place)
    .map(({ group, place }) => ({ id: group.id, sort_order: place }));
}
