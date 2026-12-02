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
        category_id: null,
        outside_limits: null,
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
        category_id: null,
        outside_limits: null,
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

describe('parseBillsSearchParams category_id', () => {
  const ID = '11111111-2222-4333-8444-555555555555';

  it('reads a UUID category_id', () => {
    expect(
      parseBillsSearchParams(p(`category_id=${ID}`)).filters.category_id
    ).toBe(ID);
  });

  it('ignores a malformed category_id', () => {
    expect(
      parseBillsSearchParams(p('category_id=abc')).filters.category_id
    ).toBeNull();
  });

  it('is null when absent', () => {
    expect(parseBillsSearchParams(p('')).filters.category_id).toBeNull();
  });

  it('survives a build → parse round trip', () => {
    const { filters } = parseBillsSearchParams(
      p(`category_id=${ID}&date_from=2026-10-01`)
    );
    const built = buildBillsQueryParams(filters, 1, 20);
    const back = parseBillsSearchParams(
      new URLSearchParams(built as Record<string, string>)
    );
    expect(back.filters.category_id).toBe(ID);
    expect(back.filters.date_from).toBe('2026-10-01');
  });
});

describe('parseBillsSearchParams outside_limits', () => {
  const ID = '11111111-2222-4333-8444-555555555555';
  const parse = (q: string): ConfirmedBillsFilters =>
    parseBillsSearchParams(p(q)).filters;

  it('reads a valid type and period', () => {
    expect(parse('outside_limits=QUARTERLY&period=2026-10-01')).toMatchObject({
      outside_limits: { period_type: 'QUARTERLY', date: '2026-10-01' },
    });
  });

  it('is null for an unknown period type', () => {
    expect(
      parse('outside_limits=WEEKLY&period=2026-10-01').outside_limits
    ).toBeNull();
  });

  it('is null for an invalid date', () => {
    expect(
      parse('outside_limits=MONTHLY&period=2026-13-01').outside_limits
    ).toBeNull();
  });

  it('is null when only one of the two is present', () => {
    expect(parse('outside_limits=MONTHLY').outside_limits).toBeNull();
    expect(parse('period=2026-10-01').outside_limits).toBeNull();
  });

  it('yields to a valid category_id', () => {
    const f = parse(
      `category_id=${ID}&outside_limits=MONTHLY&period=2026-10-01`
    );
    expect(f.outside_limits).toBeNull();
    expect(f.category_id).toBe(ID);
  });

  it('survives a build → parse round trip', () => {
    const { filters } = parseBillsSearchParams(
      p('outside_limits=YEARLY&period=2026-01-01')
    );
    const built = buildBillsQueryParams(filters, 1, 20);
    const back = parseBillsSearchParams(
      new URLSearchParams(built as Record<string, string>)
    );
    expect(back.filters.outside_limits).toEqual({
      period_type: 'YEARLY',
      date: '2026-01-01',
    });
  });
});
