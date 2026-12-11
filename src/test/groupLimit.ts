import type { SpendingLimit } from '@/types/categoryLimits';

/** A limit of a category group, as `GET /category-limits` lists it. */
export const makeGroupLimit = (
  id = 'g1',
  name = 'Groceries'
): SpendingLimit => ({
  id: `limit-${id}`,
  category_id: null,
  category_name: null,
  category_archived: null,
  target: { type: 'group', id, name },
  period_type: 'MONTHLY',
  amount: 400,
  currency: 'EUR',
  effective_from: '2026-11-01',
  effective_to: null,
});
