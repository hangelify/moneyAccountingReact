import { describe, it, expect } from 'vitest';
import type { UseQueryResult } from '@tanstack/react-query';
import { ApiError } from '@/auth/apiError';
import type { ConfirmedBillsFilters } from '@/api/buildBillsQueryParams';
import type { BillResponseDto } from '@/types/bills';
import type { ConfirmedBillsResponse } from '@/types/billsSlice';
import { listSlice, shownList, type SliceView } from './listSlice';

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
  slice: null,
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
  slice: {
    kind: 'outside_limits',
    period: { period_type: 'MONTHLY', date: '2026-11-15' },
  },
});
const category = (id: string): Partial<ConfirmedBillsFilters> => ({
  slice: { kind: 'category', id, period: null },
});

describe('listSlice', () => {
  it('is null when the list is not sliced', () => {
    expect(listSlice(filters(), query({ data: plain }))).toBeNull();
  });

  it('takes an outside response whose start is the period of the date', () => {
    const view = listSlice(OUTSIDE, query({ data: outside() }));
    expect(view?.slice).toEqual(OUTSIDE.slice);
    expect(view?.data).not.toBeNull();
  });

  it('ignores a placeholder outside response of another period type', () => {
    const view = listSlice(
      OUTSIDE,
      query({
        data: outside('QUARTERLY', '2026-10-01'),
        isPlaceholderData: true,
      })
    );
    expect(view?.data).toBeNull();
    expect(view?.rows).toBeUndefined();
  });

  it('ignores the plain list while a slice is active', () => {
    expect(listSlice(OUTSIDE, query({ data: plain }))?.data).toBeNull();
    expect(
      listSlice(filters(category(CAT)), query({ data: plain }))?.data
    ).toBeNull();
  });

  it('marks a missing category as unavailable', () => {
    const view = listSlice(
      filters(category(CAT)),
      query({ isError: true, error: new ApiError(404, 'not found') })
    );
    expect(view?.unavailable).toBe(true);
    expect(view?.failed).toBe(false);
  });

  it('marks another error without data as failed', () => {
    const view = listSlice(
      filters(category(CAT)),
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
      filters(category(CAT)),
      query({ data: byCategory() })
    );
    expect(view?.rows?.categoryName).toBe('Food');
    const row: BillResponseDto = Object.assign({}, bill, {
      category_amount: 30,
    });
    expect(view?.rows?.amount(row)).toBe(30);
    expect(view?.rows?.amount(bill)).toBeNull();
  });

  it('trusts a current response of its kind whose id differs in case', () => {
    const view = listSlice(
      filters(category(CAT.toUpperCase())),
      query({ data: byCategory(CAT) })
    );
    expect(view?.data).not.toBeNull();
    expect(view?.rows?.categoryName).toBe('Food');
  });

  it('ignores a placeholder of another category', () => {
    const view = listSlice(
      filters(category(CAT)),
      query({ data: byCategory('cat-2'), isPlaceholderData: true })
    );
    expect(view?.data).toBeNull();
  });

  it('ignores a placeholder outside response of another period', () => {
    const view = listSlice(
      OUTSIDE,
      query({ data: outside('MONTHLY', '2026-10-01'), isPlaceholderData: true })
    );
    expect(view?.data).toBeNull();
  });
});

describe('listSlice: group', () => {
  const GROUP = 'g-1';
  const DAIRY = 'c-dairy';
  const groupFilters = (category: string | null): ConfirmedBillsFilters =>
    filters({
      slice: {
        kind: 'group',
        id: GROUP,
        category,
        period: { period_type: 'MONTHLY', date: '2026-12-10' },
      },
    });
  const byGroup = (
    over: { id?: string; category?: string | null; start?: string } = {}
  ): ConfirmedBillsResponse => ({
    data: [{ ...bill, group_amount: 40 }],
    meta: META,
    group: { id: over.id ?? GROUP, name: 'Food' },
    category:
      over.category == null
        ? null
        : { id: over.category, name: 'Dairy', archived: false },
    period_type: 'MONTHLY',
    start: over.start ?? '2026-12-01',
    end: '2027-01-01',
    group_total: 40,
    household_currency: 'EUR',
    unconverted_lines: 0,
  });
  const placeholder = (
    data: ConfirmedBillsResponse
  ): UseQueryResult<ConfirmedBillsResponse> =>
    query({ data, isPlaceholderData: true });

  it('takes its response and reads the group share', () => {
    const view = listSlice(groupFilters(null), query({ data: byGroup() }));
    expect(view?.data).not.toBeNull();
    expect(view?.rows?.categoryName).toBe('Food');
    const row: BillResponseDto = Object.assign({}, bill, { group_amount: 40 });
    expect(view?.rows?.amount(row)).toBe(40);
    expect(view?.rows?.amount(bill)).toBeNull();
  });

  it('names the share after the filtered category', () => {
    const view = listSlice(
      groupFilters(DAIRY),
      query({ data: byGroup({ category: DAIRY }) })
    );
    expect(view?.rows?.categoryName).toBe('Dairy');
    expect(view?.rows?.noCategory).toBe(false);
  });

  it('marks the share of lines without a category', () => {
    const view = listSlice(groupFilters('none'), query({ data: byGroup() }));
    expect(view?.rows?.categoryName).toBeNull();
    expect(view?.rows?.noCategory).toBe(true);
  });

  it('keeps a placeholder of the same category of the same group', () => {
    const view = listSlice(
      groupFilters(DAIRY),
      placeholder(byGroup({ category: DAIRY }))
    );
    expect(view?.data).not.toBeNull();
    expect(view?.stale).toBe(true);
  });

  it('ignores a placeholder of another group, category or period', () => {
    for (const [f, data] of [
      [groupFilters(DAIRY), byGroup({ id: 'g-2', category: DAIRY })],
      [groupFilters(DAIRY), byGroup({ category: 'c-meat' })],
      [groupFilters(DAIRY), byGroup({ category: DAIRY, start: '2026-11-01' })],
      // The whole group and its lines without a category both come with
      // category null: neither can be told from the other.
      [groupFilters('none'), byGroup()],
      [groupFilters(null), byGroup()],
      [groupFilters('none'), byGroup({ category: DAIRY })],
    ] as const) {
      expect(listSlice(f, placeholder(data))?.data).toBeNull();
    }
  });

  it('is unavailable on a 404', () => {
    const view = listSlice(
      groupFilters(null),
      query({ isError: true, error: new ApiError(404, 'not found') })
    );
    expect(view?.unavailable).toBe(true);
    expect(view?.failed).toBe(false);
  });
});

describe('shownList', () => {
  const CATEGORY = filters(category(CAT));
  const slice = (q: UseQueryResult<ConfirmedBillsResponse>): SliceView => {
    const view = listSlice(CATEGORY, q);
    if (!view) throw new Error('expected a slice');
    return view;
  };

  it('passes the data and loading through without a slice', () => {
    const loading = query({ isLoading: true });
    expect(shownList(null, loading)).toEqual({
      data: undefined,
      isLoading: true,
    });
    const loaded = query({ data: plain, isLoading: false });
    expect(shownList(null, loaded)).toEqual({ data: plain, isLoading: false });
  });

  it('loads instead of showing a placeholder of another list', () => {
    const q = query({ data: plain, isPlaceholderData: true, isLoading: false });
    expect(shownList(slice(q), q)).toEqual({
      data: undefined,
      isLoading: true,
    });
  });

  it('shows nothing for an unavailable category', () => {
    const q = query({
      isError: true,
      error: new ApiError(404, 'not found'),
      isLoading: false,
    });
    expect(shownList(slice(q), q).data).toBeUndefined();
  });

  it("keeps the slice's own stale data", () => {
    const data = byCategory();
    const q = query({ data, isPlaceholderData: true, isLoading: false });
    expect(shownList(slice(q), q)).toEqual({ data, isLoading: false });
  });
});
