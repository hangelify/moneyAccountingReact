import { addDays } from '@/lib/isoDate';

/** The confirmed bills of a category over a report period. The report's
 *  `end` is exclusive and the list's `date_to` inclusive; duplicates stay
 *  out, so the list's category total matches the report's spent. */
export function billsLinkForCategory(
  categoryId: string,
  start: string,
  end: string
): string {
  const sp = new URLSearchParams({
    category_id: categoryId,
    date_from: start,
    date_to: addDays(end, -1),
  });
  return `/bills/confirmed?${sp.toString()}`;
}
