import type { LimitReportGroupCategory } from '@/types/limitReport';

/** Whether a group's line was moved to the group by hand. A line without a
 *  category always was; a category was when it is not one of the group's
 *  (`members`: its category ids, null when the group list is not loaded).
 *  An archived category is in no group, so nothing can be said of it. */
export function isManualLine(
  line: LimitReportGroupCategory,
  members: ReadonlySet<string> | null
): boolean {
  if (line.category_id === null) return true;
  if (line.category_archived || members === null) return false;
  return !members.has(line.category_id);
}
