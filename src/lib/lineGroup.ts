import type { BillEditItem, CategoryRef, SubCategoryRef } from '@/types/bills';
import type { CategoryGroupList, LineGroup } from '@/types/categoryGroups';

/** The group a category is in, as a non-manual line group; null: none. */
export function groupOfCategory(
  list: CategoryGroupList,
  categoryId: string
): LineGroup | null {
  const group = list.groups.find((g) =>
    g.categories.some((c) => c.id === categoryId)
  );
  return group ? { id: group.id, name: group.name, manual: false } : null;
}

/**
 * The patch for a newly picked category: a non-manual group follows it, a
 * manual one stays. Groups not loaded yet (`list` undefined) leave the group,
 * unless the category is cleared: a non-manual group needs a category.
 */
export function categoryPatch(
  item: Pick<BillEditItem, 'group'>,
  next: { category: CategoryRef | null; sub_category: SubCategoryRef | null },
  list: CategoryGroupList | undefined
): Partial<BillEditItem> {
  const patch: Partial<BillEditItem> = {
    ...next,
    category_confidence: 1,
    category_reasoning: undefined,
  };
  if (item.group?.manual) return patch;
  if (!list)
    return next.category || !item.group ? patch : { ...patch, group: null };
  const group = next.category ? groupOfCategory(list, next.category.id) : null;
  return group?.id === item.group?.id ? patch : { ...patch, group };
}
