import type { ReactNode } from 'react';
import { beforeEach, describe, it, expect, vi } from 'vitest';
import { renderHook, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { billsApi } from '@/api/bills';
import { ApiError } from '@/auth/apiError';
import type { ConfirmedBillsFilters } from '@/api/buildBillsQueryParams';
import {
  HouseholdTestProvider,
  makeHouseholdValue,
  TEST_HOUSEHOLDS,
} from '@/test/household';
import { useConfirmedBills } from './useConfirmedBills';

vi.mock('@/api/bills', () => ({
  billsApi: {
    list: vi.fn(),
    listByCategory: vi.fn(),
    listOutsideLimits: vi.fn(),
    listByGroup: vi.fn(),
  },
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
  slice: null,
};

function makeWrapper(
  queries: { retry: number | false; retryDelay?: number } = { retry: false }
) {
  return function Wrapper({
    children,
  }: {
    children: ReactNode;
  }): React.JSX.Element {
    return renderTree(children, queries);
  };
}

function renderTree(
  children: ReactNode,
  queries: { retry: number | false; retryDelay?: number }
): React.JSX.Element {
  const client = new QueryClient({ defaultOptions: { queries } });
  const value = makeHouseholdValue({
    activeHousehold: TEST_HOUSEHOLDS[0] ?? null,
  });
  return (
    <QueryClientProvider client={client}>
      <HouseholdTestProvider value={value}>{children}</HouseholdTestProvider>
    </QueryClientProvider>
  );
}

const wrapper = makeWrapper();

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

  it('lists by category for a category slice', async () => {
    vi.mocked(billsApi.listByCategory).mockResolvedValue({
      ...EMPTY_PAGE,
      category: { id: CAT, name: 'Еда', archived: false },
      category_total: 0,
      household_currency: 'EUR',
      unconverted_lines: 0,
    });
    const slice = { kind: 'category', id: CAT, period: null } as const;
    const filters = { ...FILTERS, slice };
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

  it('lists a group for a group slice', async () => {
    vi.mocked(billsApi.listByGroup).mockResolvedValue({
      ...EMPTY_PAGE,
      group: { id: 'g1', name: 'Food' },
      category: null,
      period_type: 'MONTHLY',
      start: '2026-12-01',
      end: '2027-01-01',
      group_total: 0,
      household_currency: 'EUR',
      unconverted_lines: 0,
    });
    const filters = {
      ...FILTERS,
      slice: {
        kind: 'group',
        id: 'g1',
        category: null,
        period: { period_type: 'MONTHLY', date: '2026-12-01' },
      } as const,
    };
    const { result } = renderHook(() => useConfirmedBills(filters, 1, 20), {
      wrapper,
    });
    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(billsApi.listByGroup).toHaveBeenCalledWith(
      TEST_HOUSEHOLDS[0]?.id,
      filters,
      1,
      20
    );
    expect(billsApi.list).not.toHaveBeenCalled();
  });

  it('lists outside limits for an outside-limits slice', async () => {
    vi.mocked(billsApi.listOutsideLimits).mockResolvedValue({
      ...EMPTY_PAGE,
      period_type: 'MONTHLY',
      start: '2026-10-01',
      end: '2026-11-01',
      other_total: 0,
      household_currency: 'EUR',
      unconverted_lines: 0,
    });
    const slice = {
      kind: 'outside_limits',
      period: { period_type: 'MONTHLY', date: '2026-10-01' },
    } as const;
    const filters = { ...FILTERS, slice };
    const { result } = renderHook(() => useConfirmedBills(filters, 1, 20), {
      wrapper,
    });
    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(billsApi.listOutsideLimits).toHaveBeenCalledWith(
      TEST_HOUSEHOLDS[0]?.id,
      filters,
      1,
      20
    );
    expect(billsApi.list).not.toHaveBeenCalled();
  });

  it('does not retry a 404', async () => {
    vi.mocked(billsApi.list).mockRejectedValue(new ApiError(404, {}));
    const { result } = renderHook(() => useConfirmedBills(FILTERS, 1, 20), {
      wrapper: makeWrapper({ retry: 1, retryDelay: 0 }),
    });
    await waitFor(() => expect(result.current.isError).toBe(true));
    expect(billsApi.list).toHaveBeenCalledTimes(1);
  });

  it('retries a 500 once', async () => {
    vi.mocked(billsApi.list).mockRejectedValue(new ApiError(500, {}));
    // The client would retry three times; the hook caps it at one.
    const { result } = renderHook(() => useConfirmedBills(FILTERS, 1, 20), {
      wrapper: makeWrapper({ retry: 3, retryDelay: 0 }),
    });
    await waitFor(() => expect(result.current.isError).toBe(true));
    expect(billsApi.list).toHaveBeenCalledTimes(2);
  });
});
