import type { CategoryLimit } from '@/types/categoryLimits';

export const makeLimit = (
  overrides: Partial<CategoryLimit> = {}
): CategoryLimit => ({
  id: 'l1',
  category_id: 'c1',
  category_name: 'Food',
  category_archived: false,
  period_type: 'MONTHLY',
  amount: 300,
  currency: 'EUR',
  effective_from: '2026-11-01',
  effective_to: null,
  ...overrides,
});
