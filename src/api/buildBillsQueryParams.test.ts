import { describe, it, expect } from 'vitest';
import { buildBillsQueryParams } from './buildBillsQueryParams';
import type { ConfirmedBillsFilters } from './buildBillsQueryParams';

const empty: ConfirmedBillsFilters = {
  date_from: null,
  date_to: null,
  market_names: [],
  amount_min: null,
  amount_max: null,
  currency: null,
  include_duplicates: false,
  slice: null,
};

describe('buildBillsQueryParams', () => {
  it('emits only page and limit when no filters set', () => {
    expect(buildBillsQueryParams(empty, 1, 20)).toEqual({
      page: '1',
      limit: '20',
    });
  });

  it('emits date_from and date_to when set', () => {
    const out = buildBillsQueryParams(
      { ...empty, date_from: '2026-01-01', date_to: '2026-06-30' },
      1,
      20
    );
    expect(out).toMatchObject({
      date_from: '2026-01-01',
      date_to: '2026-06-30',
    });
  });

  it('emits market_names as a string[] for repeat-key serialization', () => {
    const out = buildBillsQueryParams(
      { ...empty, market_names: ['Lidl', 'Kaufland'] },
      1,
      20
    );
    expect(out.market_names).toEqual(['Lidl', 'Kaufland']);
  });

  it('omits market_names entirely when empty', () => {
    const out = buildBillsQueryParams(empty, 1, 20);
    expect('market_names' in out).toBe(false);
  });

  it('emits amount_range=gt_X,lt_Y when both bounds set', () => {
    const out = buildBillsQueryParams(
      { ...empty, amount_min: 100, amount_max: 500 },
      1,
      20
    );
    expect(out.amount_range).toBe('gt_100,lt_500');
  });

  it('emits amount_range=gt_X when only min set', () => {
    const out = buildBillsQueryParams(
      { ...empty, amount_min: 100, amount_max: null },
      1,
      20
    );
    expect(out.amount_range).toBe('gt_100');
  });

  it('emits amount_range=lt_Y when only max set', () => {
    const out = buildBillsQueryParams(
      { ...empty, amount_min: null, amount_max: 500 },
      1,
      20
    );
    expect(out.amount_range).toBe('lt_500');
  });

  it('omits amount_range when neither bound set', () => {
    const out = buildBillsQueryParams(empty, 1, 20);
    expect('amount_range' in out).toBe(false);
  });

  it('emits currency when set', () => {
    const out = buildBillsQueryParams({ ...empty, currency: 'EUR' }, 1, 20);
    expect(out.currency).toBe('EUR');
  });

  it('clamps limit to 100', () => {
    expect(buildBillsQueryParams(empty, 1, 999).limit).toBe('100');
  });

  it('floors page and limit to integers >= 1', () => {
    expect(buildBillsQueryParams(empty, 0, 0)).toMatchObject({
      page: '1',
      limit: '1',
    });
  });
});

describe('buildBillsQueryParams include_duplicates', () => {
  it('sends include_duplicates=true only when on', () => {
    expect(
      buildBillsQueryParams({ ...empty, include_duplicates: true }, 1, 20)
        .include_duplicates
    ).toBe('true');
    expect(buildBillsQueryParams(empty, 1, 20)).not.toHaveProperty(
      'include_duplicates'
    );
  });
});

describe('buildBillsQueryParams slice', () => {
  const CAT = '11111111-2222-4333-8444-555555555555';
  const GROUP = '99999999-2222-4333-8444-555555555555';
  const month = { period_type: 'MONTHLY', date: '2026-12-01' } as const;
  const SLICE_KEYS = [
    'category_id',
    'group_id',
    'group_category',
    'outside_limits',
    'period_type',
    'period',
  ];

  it('emits no slice key without a slice', () => {
    const out = buildBillsQueryParams(empty, 1, 20);
    for (const k of SLICE_KEYS) expect(out).not.toHaveProperty(k);
  });

  it('emits only category_id for a category without a period', () => {
    const out = buildBillsQueryParams(
      { ...empty, slice: { kind: 'category', id: CAT, period: null } },
      1,
      20
    );
    expect(out.category_id).toBe(CAT);
    expect(out).not.toHaveProperty('period_type');
    expect(out).not.toHaveProperty('period');
  });

  it('emits period_type and period for a category with a period', () => {
    const out = buildBillsQueryParams(
      { ...empty, slice: { kind: 'category', id: CAT, period: month } },
      1,
      20
    );
    expect(out).toMatchObject({
      category_id: CAT,
      period_type: 'MONTHLY',
      period: '2026-12-01',
    });
  });

  it('emits a group with its period and category', () => {
    const out = buildBillsQueryParams(
      {
        ...empty,
        slice: { kind: 'group', id: GROUP, category: 'none', period: month },
      },
      1,
      20
    );
    expect(out).toMatchObject({
      group_id: GROUP,
      period_type: 'MONTHLY',
      period: '2026-12-01',
      group_category: 'none',
    });
    expect(out).not.toHaveProperty('category_id');
  });

  it('omits group_category for a whole group', () => {
    const out = buildBillsQueryParams(
      {
        ...empty,
        slice: { kind: 'group', id: GROUP, category: null, period: month },
      },
      1,
      20
    );
    expect(out).not.toHaveProperty('group_category');
  });

  it('emits outside_limits and period, with include_duplicates', () => {
    const out = buildBillsQueryParams(
      {
        ...empty,
        include_duplicates: true,
        slice: {
          kind: 'outside_limits',
          period: { period_type: 'MONTHLY', date: '2026-11-01' },
        },
      },
      1,
      20
    );
    expect(out.outside_limits).toBe('MONTHLY');
    expect(out.period).toBe('2026-11-01');
    expect(out).not.toHaveProperty('period_type');
    expect(out.include_duplicates).toBe('true');
  });
});
