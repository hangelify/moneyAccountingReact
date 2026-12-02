import { describe, it, expect } from 'vitest';
import type { UseQueryResult } from '@tanstack/react-query';
import { ApiError } from '@/auth/apiError';
import type { ConfirmedBillsFilters } from '@/api/buildBillsQueryParams';
import type { BillResponseDto } from '@/types/bills';
import type { ConfirmedBillsResponse } from '@/types/billsSlice';
import { listSlice } from './listSlice';

const CAT = 'cat-1';
const META = { total: 1, page: 1, limit: 20, total_pages: 1 };

const filters = (
  over: Partial<ConfirmedBillsFilters> = {}
): ConfirmedBillsFilters => ({
  date_from: null,
  date_to: null,
  market_names: [],
  amount_min: null,
  amount_max: null,
  currency: null,
  include_duplicates: false,
  category_id: null,
  outside_limits: null,
  ...over,
});

const query = (
  over: Partial<UseQueryResult<ConfirmedBillsResponse>>
): UseQueryResult<ConfirmedBillsResponse> =>
  ({
    data: undefined,
    isError: false,
    error: null,
    isPlaceholderData: false,
    ...over,
  }) as UseQueryResult<ConfirmedBillsResponse>;

const bill: BillResponseDto = {
  id: 'b1',
  bill_date: '2026-11-05',
  total_amount: 55,
  amount_mismatch: false,
  currency: 'EUR',
  description: null,
  market: null,
  created_at: '2026-11-05T10:00:00Z',
  status: 'confirmed',
  household_currency: 'EUR',
  household_amount: 55,
};

const byCategory = (id = CAT): ConfirmedBillsResponse => ({
  data: [{ ...bill, category_amount: 30 }],
  meta: META,
  category: { id, name: 'Food', archived: false },
  category_total: 30,
  household_currency: 'EUR',
  unconverted_lines: 0,
});

const outside = (
  period_type: 'MONTHLY' | 'QUARTERLY' = 'MONTHLY',
  start = '2026-11-01'
): ConfirmedBillsResponse => ({
  data: [{ ...bill, other_amount: 12.5 }],
  meta: META,
  period_type,
  start,
  end: '2026-12-01',
  other_total: 12.5,
  household_currency: 'EUR',
  unconverted_lines: 0,
});

const plain: ConfirmedBillsResponse = { data: [bill], meta: META };

const OUTSIDE = filters({
  outside_limits: { period_type: 'MONTHLY', date: '2026-11-15' },
});

describe('listSlice', () => {
  it('is null when the list is not sliced', () => {
    expect(listSlice(filters(), query({ data: plain }))).toBeNull();
  });

  it('prefers the category when both are set', () => {
    const view = listSlice(
      { ...OUTSIDE, category_id: CAT },
      query({ data: byCategory() })
    );
    expect(view?.kind).toBe('category');
    expect(view?.outsideLimits).toBeNull();
    expect(view?.data).not.toBeNull();
  });

  it('takes an outside response whose start is the period of the date', () => {
    const view = listSlice(OUTSIDE, query({ data: outside() }));
    expect(view?.kind).toBe('outside_limits');
    expect(view?.outsideLimits).toEqual(OUTSIDE.outside_limits);
    expect(view?.data).not.toBeNull();
  });

  it('ignores an outside response of another period type', () => {
    const view = listSlice(
      OUTSIDE,
      query({ data: outside('QUARTERLY', '2026-10-01') })
    );
    expect(view?.data).toBeNull();
    expect(view?.rows).toBeUndefined();
  });

  it('ignores an outside response of another period', () => {
    const view = listSlice(
      OUTSIDE,
      query({ data: outside('MONTHLY', '2026-10-01') })
    );
    expect(view?.data).toBeNull();
  });

  it('ignores the plain list while a slice is active', () => {
    expect(listSlice(OUTSIDE, query({ data: plain }))?.data).toBeNull();
    expect(
      listSlice(filters({ category_id: CAT }), query({ data: plain }))?.data
    ).toBeNull();
  });

  it('ignores another category', () => {
    const view = listSlice(
      filters({ category_id: CAT }),
      query({ data: byCategory('cat-2') })
    );
    expect(view?.data).toBeNull();
  });

  it('marks a missing category as unavailable', () => {
    const view = listSlice(
      filters({ category_id: CAT }),
      query({ isError: true, error: new ApiError(404, 'not found') })
    );
    expect(view?.unavailable).toBe(true);
    expect(view?.failed).toBe(false);
  });

  it('marks another error without data as failed', () => {
    const view = listSlice(
      filters({ category_id: CAT }),
      query({ isError: true, error: new ApiError(500, 'boom') })
    );
    expect(view?.unavailable).toBe(false);
    expect(view?.failed).toBe(true);
  });

  it('never marks the outside slice as unavailable', () => {
    const view = listSlice(
      OUTSIDE,
      query({ isError: true, error: new ApiError(404, 'not found') })
    );
    expect(view?.unavailable).toBe(false);
    expect(view?.failed).toBe(true);
  });

  it('marks placeholder data as stale', () => {
    const view = listSlice(
      OUTSIDE,
      query({ data: outside(), isPlaceholderData: true })
    );
    expect(view?.stale).toBe(true);
  });

  it('reads the outside share of a row', () => {
    const view = listSlice(OUTSIDE, query({ data: outside() }));
    expect(view?.rows?.categoryName).toBeNull();
    expect(view?.rows?.currency).toBe('EUR');
    const row: BillResponseDto = Object.assign({}, bill, {
      other_amount: 12.5,
    });
    expect(view?.rows?.amount(row)).toBe(12.5);
    expect(view?.rows?.amount(bill)).toBeNull();
  });

  it('reads the category share of a row', () => {
    const view = listSlice(
      filters({ category_id: CAT }),
      query({ data: byCategory() })
    );
    expect(view?.rows?.categoryName).toBe('Food');
    const row: BillResponseDto = Object.assign({}, bill, {
      category_amount: 30,
    });
    expect(view?.rows?.amount(row)).toBe(30);
    expect(view?.rows?.amount(bill)).toBeNull();
  });
});
