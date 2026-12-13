import type { RecentCategory } from '@/types/categories';
import type { CategoryRef, SubCategoryRef } from '@/types/bills';

export interface CategoryValue {
  category: CategoryRef | null;
  sub_category: SubCategoryRef | null;
  /** Set alone: the value is a whole group (`withGroups` pickers only). */
  group?: CategoryRef | null | undefined;
}

export const NONE = 'none';

// The row a value sits on. A sub-category wins, so an old line without its
// category still has its row checked.
export function rowKey(value: CategoryValue): string {
  if (value.group) return `g:${value.group.id}`;
  if (value.sub_category) return `s:${value.sub_category.id}`;
  if (value.category) return `c:${value.category.id}`;
  return NONE;
}

export function recentValue(r: RecentCategory): CategoryValue {
  return {
    category: r.category,
    sub_category: r.sub_category && {
      ...r.sub_category,
      category_name: r.category.name,
    },
  };
}
