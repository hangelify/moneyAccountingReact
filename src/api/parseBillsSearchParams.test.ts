import { describe, it, expect } from 'vitest';
import {
  buildBillsQueryParams,
  type ConfirmedBillsFilters,
} from '@/api/buildBillsQueryParams';
import { parseBillsSearchParams } from './parseBillsSearchParams';

function p(qs: string): URLSearchParams {
  return new URLSearchParams(qs);
}

describe('parseBillsSearchParams', () => {
  it('returns defaults for empty query', () => {
    expect(parseBillsSearchParams(p(''))).toEqual({
      filters: {
        date_from: null,
        date_to: null,
        market_names: [],
        amount_min: null,
        amount_max: null,
        currency: null,
        include_duplicates: false,
        slice: null,
      },
      page: 1,
      limit: 20,
    });
  });

  it('parses every filter and pagination value', () => {
    const r = parseBillsSearchParams(
      p(
        'date_from=2026-01-01&date_to=2026-06-30' +
          '&market_names=Lidl&market_names=Kaufland' +
          '&amount_range=gt_100,lt_500&currency=EUR&page=2&limit=50'
      )
    );
    expect(r).toEqual({
      filters: {
        date_from: '2026-01-01',
        date_to: '2026-06-30',
        market_names: ['Lidl', 'Kaufland'],
        amount_min: 100,
        amount_max: 500,
        currency: 'EUR',
        include_duplicates: false,
        slice: null,
      },
      page: 2,
      limit: 50,
    });
  });

  it('parses amount_range=gt_X only', () => {
    const r = parseBillsSearchParams(p('amount_range=gt_100'));
    expect(r.filters.amount_min).toBe(100);
    expect(r.filters.amount_max).toBeNull();
  });

  it('parses amount_range=lt_Y only', () => {
    const r = parseBillsSearchParams(p('amount_range=lt_500'));
    expect(r.filters.amount_min).toBeNull();
    expect(r.filters.amount_max).toBe(500);
  });

  it('coerces malformed amount_range to null bounds', () => {
    const r = parseBillsSearchParams(p('amount_range=foo,bar'));
    expect(r.filters.amount_min).toBeNull();
    expect(r.filters.amount_max).toBeNull();
  });

  it('coerces invalid date strings to null', () => {
    const r = parseBillsSearchParams(
      p('date_from=not-a-date&date_to=2026-13-99')
    );
    expect(r.filters.date_from).toBeNull();
    expect(r.filters.date_to).toBeNull();
  });

  it('coerces unknown currency to null', () => {
    const r = parseBillsSearchParams(p('currency=ZZZ'));
    expect(r.filters.currency).toBeNull();
  });

  it('coerces non-numeric page/limit to defaults', () => {
    const r = parseBillsSearchParams(p('page=abc&limit=xyz'));
    expect(r.page).toBe(1);
    expect(r.limit).toBe(20);
  });

  it('clamps limit to 100', () => {
    expect(parseBillsSearchParams(p('limit=500')).limit).toBe(100);
  });

  it('dedupes and filters empty market_names', () => {
    const r = parseBillsSearchParams(
      p('market_names=Lidl&market_names=Lidl&market_names=')
    );
    expect(r.filters.market_names).toEqual(['Lidl']);
  });
});

describe('parseBillsSearchParams include_duplicates', () => {
  it("parses include_duplicates only from 'true'", () => {
    expect(
      parseBillsSearchParams(p('include_duplicates=true')).filters
        .include_duplicates
    ).toBe(true);
    for (const qs of ['include_duplicates=yes', 'include_duplicates=1', '']) {
      expect(parseBillsSearchParams(p(qs)).filters.include_duplicates).toBe(
        false
      );
    }
  });

  it('round-trips through buildBillsQueryParams', () => {
    const { filters } = parseBillsSearchParams(p('include_duplicates=true'));
    const built = buildBillsQueryParams(filters, 1, 20);
    const sp = new URLSearchParams(built as Record<string, string>);
    expect(parseBillsSearchParams(sp).filters.include_duplicates).toBe(true);
  });
});

describe('parseBillsSearchParams slice', () => {
  const ID = '11111111-2222-4333-8444-555555555555';
  const GROUP = '99999999-2222-4333-8444-555555555555';
  const GROUP_QS = `group_id=${GROUP}&period_type=MONTHLY&period=2026-12-01`;
  const slice = (q: string): ConfirmedBillsFilters['slice'] =>
    parseBillsSearchParams(p(q)).filters.slice;
  const roundTrip = (q: string): ConfirmedBillsFilters => {
    const { filters } = parseBillsSearchParams(p(q));
    const built = buildBillsQueryParams(filters, 1, 20);
    return parseBillsSearchParams(
      new URLSearchParams(built as Record<string, string>)
    ).filters;
  };

  it('is null when absent', () => {
    expect(slice('')).toBeNull();
  });

  it('reads an old category link', () => {
    expect(slice(`category_id=${ID}`)).toEqual({
      kind: 'category',
      id: ID,
      period: null,
    });
  });

  it('ignores a malformed category_id', () => {
    expect(slice('category_id=abc')).toBeNull();
  });

  it('reads a category with its period', () => {
    expect(
      slice(`category_id=${ID}&period_type=QUARTERLY&period=2026-10-01`)
    ).toEqual({
      kind: 'category',
      id: ID,
      period: { period_type: 'QUARTERLY', date: '2026-10-01' },
    });
  });

  it('reads a category without a period when only one period key is set', () => {
    expect(slice(`category_id=${ID}&period_type=MONTHLY`)).toEqual({
      kind: 'category',
      id: ID,
      period: null,
    });
    expect(slice(`category_id=${ID}&period=2026-10-01`)).toEqual({
      kind: 'category',
      id: ID,
      period: null,
    });
  });

  it('reads a whole group', () => {
    expect(slice(GROUP_QS)).toEqual({
      kind: 'group',
      id: GROUP,
      category: null,
      period: { period_type: 'MONTHLY', date: '2026-12-01' },
    });
  });

  it('reads a group with a category or none', () => {
    expect(slice(`${GROUP_QS}&group_category=${ID}`)).toMatchObject({
      kind: 'group',
      category: ID,
    });
    expect(slice(`${GROUP_QS}&group_category=none`)).toMatchObject({
      kind: 'group',
      category: 'none',
    });
  });

  it('drops an incomplete or malformed group', () => {
    expect(slice(`group_id=${GROUP}&period_type=MONTHLY`)).toBeNull();
    expect(slice(`group_id=${GROUP}&period=2026-12-01`)).toBeNull();
    expect(
      slice('group_id=abc&period_type=MONTHLY&period=2026-12-01')
    ).toBeNull();
    expect(slice(`${GROUP_QS}&group_category=xyz`)).toBeNull();
  });

  it('reads an old outside-limits link', () => {
    expect(slice('outside_limits=QUARTERLY&period=2026-10-01')).toEqual({
      kind: 'outside_limits',
      period: { period_type: 'QUARTERLY', date: '2026-10-01' },
    });
  });

  it('drops an unknown type, an invalid date or a missing half', () => {
    expect(slice('outside_limits=WEEKLY&period=2026-10-01')).toBeNull();
    expect(slice('outside_limits=MONTHLY&period=2026-13-01')).toBeNull();
    expect(slice('outside_limits=MONTHLY')).toBeNull();
    expect(slice('period=2026-10-01')).toBeNull();
  });

  it('prefers a category, then a group, then outside limits', () => {
    expect(
      slice(`category_id=${ID}&${GROUP_QS}&outside_limits=MONTHLY`)
    ).toMatchObject({ kind: 'category', id: ID });
    expect(slice(`${GROUP_QS}&outside_limits=MONTHLY`)).toMatchObject({
      kind: 'group',
    });
  });

  it('survives a build → parse round trip', () => {
    for (const q of [
      `category_id=${ID}&date_from=2026-10-01`,
      `category_id=${ID}&period_type=MONTHLY&period=2026-10-01`,
      `${GROUP_QS}&group_category=none`,
      'outside_limits=YEARLY&period=2026-01-01',
    ]) {
      expect(roundTrip(q).slice).toEqual(slice(q));
    }
    expect(roundTrip(`category_id=${ID}&date_from=2026-10-01`).date_from).toBe(
      '2026-10-01'
    );
  });
});
