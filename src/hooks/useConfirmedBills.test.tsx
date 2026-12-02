import type { ReactNode } from 'react';
import { beforeEach, describe, it, expect, vi } from 'vitest';
import { renderHook, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { billsApi } from '@/api/bills';
import type { ConfirmedBillsFilters } from '@/api/buildBillsQueryParams';
import {
  HouseholdTestProvider,
  makeHouseholdValue,
  TEST_HOUSEHOLDS,
} from '@/test/household';
import { useConfirmedBills } from './useConfirmedBills';

vi.mock('@/api/bills', () => ({
  billsApi: { list: vi.fn(), listByCategory: vi.fn() },
}));

const CAT = '11111111-2222-4333-8444-555555555555';
const EMPTY_PAGE = {
  data: [],
  meta: { total: 0, page: 1, limit: 20, total_pages: 0 },
};
const FILTERS: ConfirmedBillsFilters = {
  date_from: '2026-10-01',
  date_to: '2026-10-31',
  market_names: [],
  amount_min: null,
  amount_max: null,
  currency: null,
  include_duplicates: false,
  category_id: null,
  outside_limits: null,
};

function wrapper({ children }: { children: ReactNode }): React.JSX.Element {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  const value = makeHouseholdValue({
    activeHousehold: TEST_HOUSEHOLDS[0] ?? null,
  });
  return (
    <QueryClientProvider client={client}>
      <HouseholdTestProvider value={value}>{children}</HouseholdTestProvider>
    </QueryClientProvider>
  );
}

describe('useConfirmedBills', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('lists /bills when no category is set', async () => {
    vi.mocked(billsApi.list).mockResolvedValue(EMPTY_PAGE);
    const { result } = renderHook(() => useConfirmedBills(FILTERS, 1, 20), {
      wrapper,
    });
    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(billsApi.list).toHaveBeenCalledTimes(1);
    expect(billsApi.listByCategory).not.toHaveBeenCalled();
  });

  it('lists by category when category_id is set', async () => {
    vi.mocked(billsApi.listByCategory).mockResolvedValue({
      ...EMPTY_PAGE,
      category: { id: CAT, name: 'Еда', archived: false },
      category_total: 0,
      household_currency: 'EUR',
      unconverted_lines: 0,
    });
    const filters = { ...FILTERS, category_id: CAT };
    const { result } = renderHook(() => useConfirmedBills(filters, 2, 20), {
      wrapper,
    });
    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(billsApi.listByCategory).toHaveBeenCalledWith(
      TEST_HOUSEHOLDS[0]?.id,
      filters,
      2,
      20
    );
    expect(billsApi.list).not.toHaveBeenCalled();
  });
});
