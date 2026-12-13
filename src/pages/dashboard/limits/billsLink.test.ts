import { describe, it, expect } from 'vitest';
import {
  billsLinkForCategory,
  billsLinkForGroup,
  billsLinkForOutsideLimits,
} from './billsLink';

const parse = (href: string): { path: string; sp: URLSearchParams } => {
  const [path = '', qs = ''] = href.split('?');
  return { path, sp: new URLSearchParams(qs) };
};

const MONTH = {
  period_type: 'MONTHLY',
  start: '2026-10-01',
  end: '2026-11-01',
} as const;
const QUARTER = {
  period_type: 'QUARTERLY',
  start: '2026-10-01',
  end: '2027-01-01',
} as const;

describe('billsLinkForCategory', () => {
  it('opens the category by its limit period', () => {
    expect(billsLinkForCategory('c1', MONTH)).toBe(
      '/bills/confirmed?category_id=c1&period_type=MONTHLY&period=2026-10-01&date_from=2026-10-01&date_to=2026-10-31'
    );
  });

  it('ends a quarter on the last day of the quarter', () => {
    const { sp } = parse(billsLinkForCategory('c1', QUARTER));
    expect(sp.get('date_to')).toBe('2026-12-31');
    expect(sp.get('period_type')).toBe('QUARTERLY');
  });
});

describe('billsLinkForGroup', () => {
  it('opens the whole group by its limit period', () => {
    expect(billsLinkForGroup('g1', MONTH)).toBe(
      '/bills/confirmed?group_id=g1&period_type=MONTHLY&period=2026-10-01&date_from=2026-10-01&date_to=2026-10-31'
    );
  });

  it("opens one category of the group's lines, or those without one", () => {
    const { path, sp } = parse(billsLinkForGroup('g1', QUARTER, 'c-dairy'));
    expect(path).toBe('/bills/confirmed');
    expect(sp.get('group_category')).toBe('c-dairy');
    expect(sp.get('date_to')).toBe('2026-12-31');
    expect(
      parse(billsLinkForGroup('g1', MONTH, 'none')).sp.get('group_category')
    ).toBe('none');
  });
});

describe('billsLinkForOutsideLimits', () => {
  it('ends a month on its last day', () => {
    expect(
      billsLinkForOutsideLimits('MONTHLY', '2026-11-01', '2026-12-01')
    ).toBe(
      '/bills/confirmed?outside_limits=MONTHLY&period=2026-11-01&date_from=2026-11-01&date_to=2026-11-30'
    );
  });

  it('ends a quarter on the last day of the quarter', () => {
    expect(
      billsLinkForOutsideLimits('QUARTERLY', '2026-10-01', '2027-01-01')
    ).toBe(
      '/bills/confirmed?outside_limits=QUARTERLY&period=2026-10-01&date_from=2026-10-01&date_to=2026-12-31'
    );
  });
});
