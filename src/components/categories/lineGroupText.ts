import type { TFunction } from 'i18next';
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
