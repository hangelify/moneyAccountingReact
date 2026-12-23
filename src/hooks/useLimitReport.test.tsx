import type { ReactNode } from 'react';
import { afterEach, beforeEach, describe, it, expect, vi } from 'vitest';
import { renderHook, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { categoryLimitsApi } from '@/api/categoryLimits';
import type { LimitReport, LimitReportParams } from '@/types/limitReport';
import {
  HouseholdTestProvider,
  makeHouseholdValue,
  TEST_HOUSEHOLDS,
} from '@/test/household';
import { freshQueryClient, refocus, resetFocus } from '@/test/freshServer';
import { limitReportKey, useLimitReport } from './useLimitReport';

vi.mock('@/api/categoryLimits', () => ({
  categoryLimitsApi: { report: vi.fn() },
}));

const report = (currency: string): LimitReport => ({
  period_type: 'MONTHLY',
  start: '2026-11-01',
  end: '2026-12-01',
  currency,
  categories: [],
  groups: [],
  total: {
    base_limit: 0,
    carried_in: 0,
    limit: 0,
    spent: 0,
    remaining: 0,
    percent: null,
  },
  other_spent: 0,
  unconverted: [],
});

const PARAMS: LimitReportParams = { type: 'MONTHLY', date: '2026-11-01' };

function wrapperFor(client: QueryClient, index: number) {
  const value = makeHouseholdValue({
    activeHousehold: TEST_HOUSEHOLDS[index] ?? null,
  });
  return function Wrapper({
    children,
  }: {
    children: ReactNode;
  }): React.JSX.Element {
    return (
      <QueryClientProvider client={client}>
        <HouseholdTestProvider value={value}>{children}</HouseholdTestProvider>
      </QueryClientProvider>
    );
  };
}

describe('useLimitReport', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('makes no request while params is null', () => {
    const client = new QueryClient();
    const { result } = renderHook(() => useLimitReport(null), {
      wrapper: wrapperFor(client, 0),
    });
    expect(result.current.fetchStatus).toBe('idle');
    expect(categoryLimitsApi.report).not.toHaveBeenCalled();
  });

  it('fetches the report of the active household', async () => {
    const client = new QueryClient();
    vi.mocked(categoryLimitsApi.report).mockResolvedValue(report('EUR'));
    const { result } = renderHook(() => useLimitReport(PARAMS), {
      wrapper: wrapperFor(client, 0),
    });
    await waitFor(() => {
      expect(result.current.data?.currency).toBe('EUR');
    });
    expect(categoryLimitsApi.report).toHaveBeenCalledWith('hh-1', PARAMS);
  });

  it('drops the previous report when the household switches', async () => {
    const client = new QueryClient();
    vi.mocked(categoryLimitsApi.report).mockResolvedValueOnce(report('EUR'));
    let index = 0;
    const { result, rerender } = renderHook(() => useLimitReport(PARAMS), {
      wrapper: ({ children }: { children: ReactNode }) =>
        wrapperFor(client, index)({ children }),
    });
    await waitFor(() => {
      expect(result.current.data?.currency).toBe('EUR');
    });

    vi.mocked(categoryLimitsApi.report).mockReturnValueOnce(
      new Promise<LimitReport>(() => undefined)
    );
    index = 1;
    rerender();

    expect(result.current.data).toBeUndefined();
  });
});

describe('useLimitReport fresh from the server (HAN-270)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(categoryLimitsApi.report).mockResolvedValue(report('EUR'));
  });
  afterEach(resetFocus);

  const seeded = (): QueryClient => {
    const client = freshQueryClient();
    client.setQueryData([...limitReportKey('hh-1'), PARAMS], report('EUR'));
    return client;
  };

  it('refetches on mount although the cache is fresh', async () => {
    renderHook(() => useLimitReport(PARAMS), {
      wrapper: wrapperFor(seeded(), 0),
    });
    await waitFor(() => {
      expect(categoryLimitsApi.report).toHaveBeenCalledTimes(1);
    });
  });

  it('refetches when the tab regains focus', async () => {
    const { result } = renderHook(() => useLimitReport(PARAMS), {
      wrapper: wrapperFor(seeded(), 0),
    });
    await waitFor(() => {
      expect(result.current.isFetching).toBe(false);
    });
    const before = vi.mocked(categoryLimitsApi.report).mock.calls.length;
    refocus();
    await waitFor(() => {
      expect(categoryLimitsApi.report).toHaveBeenCalledTimes(before + 1);
    });
  });

  it('does not ask without a period on focus', async () => {
    renderHook(() => useLimitReport(null), {
      wrapper: wrapperFor(seeded(), 0),
    });
    refocus();
    await new Promise((r) => setTimeout(r, 50));
    expect(categoryLimitsApi.report).not.toHaveBeenCalled();
  });
});
