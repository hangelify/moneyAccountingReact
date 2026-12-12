import type {
  LimitReport,
  LimitReportCategory,
  LimitReportGroup,
} from '@/types/limitReport';

export const makeReportCategory = (
  o: Partial<LimitReportCategory> = {}
): LimitReportCategory => ({
  category_id: 'c-food',
  category_name: 'Food',
  category_archived: false,
  limit_id: 'l-food',
  limit_amount: 100,
  limit_currency: 'EUR',
  base_limit: 100,
  carry_over: true,
  carry_incomplete: false,
  unconverted_lines: 0,
  limit: 100,
  spent: 50,
  remaining: 50,
  percent: 50,
  carried_in: 0,
  carries_to: { period_type: 'MONTHLY', period_start: '2026-12-01' },
  carried_from: null,
  target: {
    type: 'category',
    id: o.category_id ?? 'c-food',
    name: o.category_name ?? 'Food',
  },
  ...o,
});

/** Groceries, over its limit; the categories sum to `spent`. */
export const makeReportGroup = (
  o: Partial<LimitReportGroup> = {}
): LimitReportGroup => ({
  limit_id: 'l-groc',
  limit_amount: 400,
  limit_currency: 'EUR',
  base_limit: 400,
  carry_over: true,
  carry_incomplete: false,
  unconverted_lines: 0,
  limit: 400,
  spent: 448,
  remaining: -48,
  percent: 112,
  carried_in: 0,
  carries_to: { period_type: 'MONTHLY', period_start: '2026-12-01' },
  carried_from: null,
  target: { type: 'group', id: 'g-groc', name: 'Groceries' },
  categories: [
    {
      category_id: 'c-dairy',
      category_name: 'Dairy',
      category_archived: false,
      spent: 300,
      unconverted_lines: 0,
    },
    {
      category_id: 'c-bread',
      category_name: 'Bread',
      category_archived: false,
      spent: 96,
      unconverted_lines: 0,
    },
    {
      category_id: 'c-cat',
      category_name: 'Cat food',
      category_archived: false,
      spent: 40,
      unconverted_lines: 0,
    },
    {
      category_id: null,
      category_name: null,
      category_archived: false,
      spent: 12,
      unconverted_lines: 0,
    },
  ],
  ...o,
});

export const makeReport = (o: Partial<LimitReport> = {}): LimitReport => ({
  period_type: 'MONTHLY',
  start: '2026-11-01',
  end: '2026-12-01',
  currency: 'EUR',
  categories: [makeReportCategory()],
  groups: [],
  total: {
    base_limit: 100,
    carried_in: 0,
    limit: 100,
    spent: 50,
    remaining: 50,
    percent: 50,
  },
  other_spent: 0,
  unconverted: [],
  ...o,
});
