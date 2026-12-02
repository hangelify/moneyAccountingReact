import { describe, it, expect } from 'vitest';
import { billsLinkForCategory, billsLinkForOutsideLimits } from './billsLink';

const parse = (href: string): { path: string; sp: URLSearchParams } => {
  const [path = '', qs = ''] = href.split('?');
  return { path, sp: new URLSearchParams(qs) };
};

describe('billsLinkForCategory', () => {
  it('ends a month on its last day', () => {
    const { path, sp } = parse(
      billsLinkForCategory('c1', '2026-10-01', '2026-11-01')
    );
    expect(path).toBe('/bills/confirmed');
    expect(sp.get('category_id')).toBe('c1');
    expect(sp.get('date_from')).toBe('2026-10-01');
    expect(sp.get('date_to')).toBe('2026-10-31');
    expect(sp.has('include_duplicates')).toBe(false);
  });

  it('ends a quarter on the last day of the quarter', () => {
    const { sp } = parse(
      billsLinkForCategory('c1', '2026-10-01', '2027-01-01')
    );
    expect(sp.get('date_to')).toBe('2026-12-31');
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
