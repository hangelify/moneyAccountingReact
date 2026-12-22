import type { TFunction } from 'i18next';
import { formatLineCategory } from '@/lib/lineCategory';
import type { CategoryRef, SubCategoryRef } from '@/types/bills';
import type { LineGroup } from '@/types/categoryGroups';

/** "Pets", "Pets · manually" or "No group", with `t` of the bills namespace. */
export function lineGroupText(
  group: LineGroup | null,
  t: TFunction<'bills'>
): string {
  if (!group) return t('review.items.group.none');
  return group.manual
    ? t('review.items.group.manual', { name: group.name })
    : group.name;
}

interface LabelledLine {
  sub_category: SubCategoryRef | null;
  // Absent on responses from before the API sent them.
  category?: CategoryRef | null | undefined;
  group?: LineGroup | null | undefined;
}

/** A line's category; with none, its group; with neither, null. */
export function formatLineLabel(
  item: LabelledLine,
  t: TFunction<'bills'>
): string | null {
  const category = formatLineCategory(item);
  if (category) return category;
  return item.group ? lineGroupText(item.group, t) : null;
}
