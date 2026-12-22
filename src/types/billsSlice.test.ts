import { describe, expect, it } from 'vitest';
import {
  isByCategory,
  isOutsideLimits,
  type ConfirmedBillsResponse,
} from './billsSlice';

const META = { total: 0, page: 1, limit: 20, total_pages: 0 };

describe('billsSlice guards', () => {
  it('recognises an outside-limits response by other_total', () => {
    const r: ConfirmedBillsResponse = {
      data: [],
      meta: META,
      period_type: 'MONTHLY',
      start: '2026-11-01',
      end: '2026-12-01',
      other_total: 0,
      household_currency: 'EUR',
      unconverted_lines: 0,
    };
    expect(isOutsideLimits(r)).toBe(true);
    expect(isByCategory(r)).toBe(false);
  });

  it('treats a plain page as neither slice', () => {
    const r: ConfirmedBillsResponse = { data: [], meta: META };
    expect(isOutsideLimits(r)).toBe(false);
    expect(isByCategory(r)).toBe(false);
  });
});
