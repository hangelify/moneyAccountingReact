import type { LimitReport, LimitReportCategory } from '@/types/limitReport';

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
  ...o,
});

export const makeReport = (o: Partial<LimitReport> = {}): LimitReport => ({
  period_type: 'MONTHLY',
  start: '2026-11-01',
  end: '2026-12-01',
  currency: 'EUR',
  categories: [makeReportCategory()],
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
