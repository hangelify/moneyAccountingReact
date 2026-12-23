import '@/i18n';
import type { ReactNode } from 'react';
import { afterEach, beforeEach, describe, it, expect, vi } from 'vitest';
import { act, renderHook, waitFor } from '@testing-library/react';
import {
  focusManager,
  QueryClient,
  QueryClientProvider,
} from '@tanstack/react-query';
import { categoryLimitsApi } from '@/api/categoryLimits';
import { ApiError } from '@/auth/apiError';
import { toast } from '@/components/ui/use-toast';
import type * as UseToastModule from '@/components/ui/use-toast';
import { makeGroupLimit } from '@/test/groupLimit';
import { makeReportCategory, makeReportGroup } from '@/test/limitReport';
import type { CategoryLimit, LimitTarget } from '@/types/categoryLimits';
import {
  categoryLimitHistoryKey,
  categoryLimitsKey,
  useCategoryLimitsQuery,
  useGroupLimitQuery,
  useLimitHistoryQuery,
  useRefreshCategoryLimits,
  useLimitsQuery,
  useRemoveLimit,
  useSaveLimit,
  useSetCarryOver,
  type SetCarryOverVars,
} from './useCategoryLimits';
import { limitReportKey } from './useLimitReport';

vi.mock('@/api/categoryLimits', () => ({
  categoryLimitsApi: {
    list: vi.fn(),
    create: vi.fn(),
    update: vi.fn(),
    remove: vi.fn(),
    createGroup: vi.fn(),
    updateGroup: vi.fn(),
    removeGroup: vi.fn(),
    setCarryOver: vi.fn(),
    history: vi.fn(),
  },
}));

vi.mock('@/components/ui/use-toast', async (importOriginal) => {
  const actual = await importOriginal<typeof UseToastModule>();
  return { ...actual, toast: vi.fn() };
});

const toastTitles = (): unknown[] =>
  vi.mocked(toast).mock.calls.map((c) => c[0].title);

const limit = (overrides: Partial<CategoryLimit> = {}): CategoryLimit => ({
  id: 'l1',
  category_id: 'c1',
  category_name: 'Food',
  category_archived: false,
  period_type: 'MONTHLY',
  amount: 300,
  currency: 'EUR',
  effective_from: '2026-11-01',
  effective_to: null,
  ...overrides,
});

const OTHER = limit({ id: 'l2', category_id: 'c2', category_name: 'Rent' });

function setup(): {
  client: QueryClient;
  wrapper: (p: { children: ReactNode }) => React.JSX.Element;
} {
  const client = new QueryClient();
  client.setQueryData(categoryLimitsKey('hh-1'), [limit(), OTHER]);
  const wrapper = ({
    children,
  }: {
    children: ReactNode;
  }): React.JSX.Element => (
    <QueryClientProvider client={client}>{children}</QueryClientProvider>
  );
  return { client, wrapper };
}

describe('limits of groups', () => {
  it('leaves limits of groups out of the limits', async () => {
    const { wrapper } = setup();
    const answer = [makeGroupLimit(), limit()];
    vi.mocked(categoryLimitsApi.list).mockResolvedValue(answer);
    const { result } = renderHook(() => useCategoryLimitsQuery('hh-9'), {
      wrapper,
    });
    await waitFor(() => {
      expect(result.current.data).toEqual([limit()]);
    });
  });

  it('keeps a limit of a group in the cache when a category limit is saved', async () => {
    const { client, wrapper } = setup();
    client.setQueryData(categoryLimitsKey('hh-1'), [makeGroupLimit(), limit()]);
    const updated = limit({ id: 'l9', amount: 450 });
    vi.mocked(categoryLimitsApi.update).mockResolvedValue(updated);
    const { result } = renderHook(() => useSaveLimit('hh-1'), {
      wrapper,
    });
    await result.current.mutateAsync({
      target: { type: 'category', id: 'c1', name: 'X' },
      hasOpenLimit: true,
      body: { period_type: 'MONTHLY', amount: 450 },
    });
    expect(client.getQueryData(categoryLimitsKey('hh-1'))).toEqual([
      makeGroupLimit(),
      updated,
    ]);
  });
});

describe('useSaveLimit with replace', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  const GROUP: LimitTarget = { type: 'group', id: 'g1', name: 'Groceries' };

  it('sends the ids of the limits to replace', async () => {
    const { wrapper } = setup();
    vi.mocked(categoryLimitsApi.createGroup).mockResolvedValue(
      makeGroupLimit()
    );
    const { result } = renderHook(() => useSaveLimit('hh-1'), { wrapper });
    await result.current.mutateAsync({
      target: GROUP,
      hasOpenLimit: false,
      body: { period_type: 'MONTHLY', amount: 400 },
      replaceLimitIds: ['l1', 'l2'],
    });
    expect(categoryLimitsApi.createGroup).toHaveBeenCalledWith('hh-1', 'g1', {
      period_type: 'MONTHLY',
      amount: 400,
      replace_limit_ids: ['l1', 'l2'],
    });
  });

  it('sends no replace_limit_ids without them', async () => {
    const { wrapper } = setup();
    vi.mocked(categoryLimitsApi.update).mockResolvedValue(limit());
    const { result } = renderHook(() => useSaveLimit('hh-1'), { wrapper });
    await result.current.mutateAsync({
      target: { type: 'category', id: 'c1', name: 'Food' },
      hasOpenLimit: true,
      body: { period_type: 'MONTHLY', amount: 300 },
    });
    expect(categoryLimitsApi.update).toHaveBeenCalledWith('hh-1', 'c1', {
      period_type: 'MONTHLY',
      amount: 300,
    });
  });

  async function saveShown(
    replaceLimitIds?: string[]
  ): Promise<{ before: number; after: number }> {
    const { wrapper } = setup();
    vi.mocked(categoryLimitsApi.list).mockResolvedValue([limit(), OTHER]);
    vi.mocked(categoryLimitsApi.createGroup).mockResolvedValue(
      makeGroupLimit()
    );
    const { result } = renderHook(
      () => ({ list: useLimitsQuery('hh-1'), save: useSaveLimit('hh-1') }),
      { wrapper }
    );
    await waitFor(() => {
      expect(result.current.list.isFetching).toBe(false);
    });
    const before = vi.mocked(categoryLimitsApi.list).mock.calls.length;
    await result.current.save.mutateAsync({
      target: GROUP,
      hasOpenLimit: false,
      body: { period_type: 'MONTHLY', amount: 400 },
      ...(replaceLimitIds && { replaceLimitIds }),
    });
    await waitFor(() => {
      expect(result.current.list.isFetching).toBe(false);
    });
    return {
      before,
      after: vi.mocked(categoryLimitsApi.list).mock.calls.length,
    };
  }

  it('refetches the limits after a replace', async () => {
    const { before, after } = await saveShown(['l1']);
    expect(after).toBe(before + 1);
  });

  it('keeps the list as is after a plain save', async () => {
    const { before, after } = await saveShown();
    expect(after).toBe(before);
  });
});

describe('useSaveLimit (categories)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('POSTs when the category has no open limit and appends the result', async () => {
    const { client, wrapper } = setup();
    const created = limit({ id: 'l3', category_id: 'c3', amount: 400 });
    vi.mocked(categoryLimitsApi.create).mockResolvedValue(created);
    const { result } = renderHook(() => useSaveLimit('hh-1'), {
      wrapper,
    });

    await result.current.mutateAsync({
      target: { type: 'category', id: 'c3', name: 'X' },
      hasOpenLimit: false,
      body: { period_type: 'MONTHLY', amount: 400 },
    });

    expect(categoryLimitsApi.create).toHaveBeenCalledWith('hh-1', {
      category_id: 'c3',
      period_type: 'MONTHLY',
      amount: 400,
    });
    expect(categoryLimitsApi.update).not.toHaveBeenCalled();
    expect(client.getQueryData(categoryLimitsKey('hh-1'))).toEqual([
      limit(),
      OTHER,
      created,
    ]);
  });

  it('refetches the history after a save', async () => {
    const { client, wrapper } = setup();
    client.setQueryData(categoryLimitHistoryKey('hh-1'), []);
    // The mount fetch still sees no history; only the post-save one does.
    vi.mocked(categoryLimitsApi.history)
      .mockResolvedValueOnce([])
      .mockResolvedValue([limit()]);
    vi.mocked(categoryLimitsApi.create).mockResolvedValue(
      limit({ id: 'l3', category_id: 'c3' })
    );
    const { result } = renderHook(
      () => ({
        history: useLimitHistoryQuery('hh-1'),
        save: useSaveLimit('hh-1'),
      }),
      { wrapper }
    );
    await waitFor(() => {
      expect(categoryLimitsApi.history).toHaveBeenCalledTimes(1);
    });

    await result.current.save.mutateAsync({
      target: { type: 'category', id: 'c3', name: 'X' },
      hasOpenLimit: false,
      body: { period_type: 'MONTHLY', amount: 400 },
    });

    await waitFor(() => {
      expect(result.current.history.data).toEqual([limit()]);
    });
  });

  it('invalidates a cached limits report after a save', async () => {
    const { client, wrapper } = setup();
    const key = [
      ...limitReportKey('hh-1'),
      { type: 'MONTHLY', date: '2026-11-01' },
    ];
    client.setQueryData(key, { categories: [] });
    vi.mocked(categoryLimitsApi.create).mockResolvedValue(
      limit({ id: 'l3', category_id: 'c3' })
    );
    const { result } = renderHook(() => useSaveLimit('hh-1'), {
      wrapper,
    });

    await result.current.mutateAsync({
      target: { type: 'category', id: 'c3', name: 'X' },
      hasOpenLimit: false,
      body: { period_type: 'MONTHLY', amount: 400 },
    });

    expect(client.getQueryState(key)?.isInvalidated).toBe(true);
  });

  it('PUTs when the category has an open limit and replaces it', async () => {
    const { client, wrapper } = setup();
    const updated = limit({ id: 'l9', amount: 450 });
    vi.mocked(categoryLimitsApi.update).mockResolvedValue(updated);
    const { result } = renderHook(() => useSaveLimit('hh-1'), {
      wrapper,
    });

    await result.current.mutateAsync({
      target: { type: 'category', id: 'c1', name: 'X' },
      hasOpenLimit: true,
      body: { period_type: 'MONTHLY', amount: 450 },
    });

    expect(categoryLimitsApi.update).toHaveBeenCalledWith('hh-1', 'c1', {
      period_type: 'MONTHLY',
      amount: 450,
    });
    expect(categoryLimitsApi.create).not.toHaveBeenCalled();
    expect(client.getQueryData(categoryLimitsKey('hh-1'))).toEqual([
      updated,
      OTHER,
    ]);
  });
});

describe('useRemoveLimit (categories)', () => {
  it('refetches the history after a removal', async () => {
    const { client, wrapper } = setup();
    client.setQueryData(categoryLimitHistoryKey('hh-1'), []);
    vi.mocked(categoryLimitsApi.history)
      .mockResolvedValueOnce([])
      .mockResolvedValue([limit({ effective_to: '2026-12-01' })]);
    vi.mocked(categoryLimitsApi.remove).mockResolvedValue(
      limit({ effective_to: '2026-12-01' })
    );
    const { result } = renderHook(
      () => ({
        history: useLimitHistoryQuery('hh-1'),
        remove: useRemoveLimit('hh-1'),
      }),
      { wrapper }
    );
    await waitFor(() => {
      expect(categoryLimitsApi.history).toHaveBeenCalledTimes(1);
    });

    await result.current.remove.mutateAsync({
      type: 'category',
      id: 'c1',
      name: 'Food',
    });

    await waitFor(() => {
      expect(result.current.history.data).toEqual([
        limit({ effective_to: '2026-12-01' }),
      ]);
    });
  });

  it('DELETEs the limit and stores its end date', async () => {
    const { client, wrapper } = setup();
    const ending = limit({ effective_to: '2026-12-01' });
    vi.mocked(categoryLimitsApi.remove).mockResolvedValue(ending);
    const { result } = renderHook(() => useRemoveLimit('hh-1'), {
      wrapper,
    });

    await result.current.mutateAsync({
      type: 'category',
      id: 'c1',
      name: 'Food',
    });

    expect(categoryLimitsApi.remove).toHaveBeenCalledWith('hh-1', 'c1');
    expect(client.getQueryData(categoryLimitsKey('hh-1'))).toEqual([
      ending,
      OTHER,
    ]);
  });
});

describe('useSetCarryOver', () => {
  const VARS: SetCarryOverVars = {
    target: { type: 'category', id: 'c1' },
    body: {
      period_type: 'MONTHLY',
      period_start: '2026-10-01',
      carry_over: false,
    },
    nextLabel: 'November 2026',
    currency: 'EUR',
  };

  beforeEach(() => {
    vi.clearAllMocks();
  });

  const run = async (): Promise<ReturnType<typeof setup>> => {
    const env = setup();
    const { result } = renderHook(() => useSetCarryOver('hh-1'), {
      wrapper: env.wrapper,
    });
    result.current.mutate(VARS);
    await waitFor(() => {
      expect(result.current.isIdle).toBe(false);
      expect(result.current.isPending).toBe(false);
    });
    return env;
  };

  it('calls the API and toasts the next period limit', async () => {
    vi.mocked(categoryLimitsApi.setCarryOver).mockResolvedValue(
      makeReportCategory({ limit: 90 })
    );
    await run();
    expect(categoryLimitsApi.setCarryOver).toHaveBeenCalledWith(
      'hh-1',
      { type: 'category', id: 'c1' },
      VARS.body
    );
    expect(toastTitles()).toEqual(['November 2026 limit: €90.00']);
  });

  it('passes a group target through', async () => {
    vi.mocked(categoryLimitsApi.setCarryOver).mockResolvedValue(
      makeReportGroup({ limit: 380 })
    );
    const env = setup();
    const { result } = renderHook(() => useSetCarryOver('hh-1'), {
      wrapper: env.wrapper,
    });
    result.current.mutate({ ...VARS, target: { type: 'group', id: 'g1' } });
    await waitFor(() => {
      expect(result.current.isSuccess).toBe(true);
    });
    expect(categoryLimitsApi.setCarryOver).toHaveBeenCalledWith(
      'hh-1',
      { type: 'group', id: 'g1' },
      VARS.body
    );
    expect(toastTitles()).toEqual(['November 2026 limit: €380.00']);
  });

  it('toasts Saved when the next limit has no rate', async () => {
    vi.mocked(categoryLimitsApi.setCarryOver).mockResolvedValue(
      makeReportCategory({ base_limit: null, limit: null })
    );
    await run();
    expect(toastTitles()).toEqual(['Saved']);
  });

  it('invalidates the report on success and on error', async () => {
    const spy = vi.spyOn(QueryClient.prototype, 'invalidateQueries');
    vi.mocked(categoryLimitsApi.setCarryOver).mockResolvedValueOnce(
      makeReportCategory()
    );
    await run();
    expect(spy).toHaveBeenCalledWith({ queryKey: limitReportKey('hh-1') });
    spy.mockClear();
    vi.mocked(categoryLimitsApi.setCarryOver).mockRejectedValueOnce(
      new ApiError(500, {})
    );
    await run();
    expect(spy).toHaveBeenCalledWith({ queryKey: limitReportKey('hh-1') });
    spy.mockRestore();
  });

  it('maps 400, 404 and other errors to toasts', async () => {
    const log = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    for (const status of [400, 404, 500]) {
      vi.mocked(categoryLimitsApi.setCarryOver).mockRejectedValueOnce(
        new ApiError(status, {}, {}, undefined, {
          url: '/households/hh-1/category-limits/c1/carry-over',
        })
      );
      await run();
    }
    expect(toastTitles()).toEqual([
      "This period can't be changed",
      'The limit for this period no longer exists — the report was refreshed',
      "Couldn't save. Please try again.",
    ]);
    expect(log).toHaveBeenCalledTimes(1);
    log.mockRestore();
  });

  it('shows no toast on 403', async () => {
    const spy = vi.spyOn(QueryClient.prototype, 'invalidateQueries');
    vi.mocked(categoryLimitsApi.setCarryOver).mockRejectedValue(
      new ApiError(403, {}, {}, undefined, {
        url: '/households/hh-1/category-limits/c1/carry-over',
      })
    );
    await run();
    expect(toast).not.toHaveBeenCalled();
    expect(spy).toHaveBeenCalledWith({ queryKey: limitReportKey('hh-1') });
    spy.mockRestore();
  });
});

const GROUP: LimitTarget = { type: 'group', id: 'g1', name: 'Groceries' };

describe('useLimitsQuery', () => {
  it('keeps limits of groups', async () => {
    const { wrapper } = setup();
    const answer = [makeGroupLimit(), limit()];
    vi.mocked(categoryLimitsApi.list).mockResolvedValue(answer);
    const { result } = renderHook(() => useLimitsQuery('hh-9'), { wrapper });
    await waitFor(() => {
      expect(result.current.data).toEqual(answer);
    });
  });
});

describe('useSaveLimit', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('POSTs a group limit and appends it', async () => {
    const { client, wrapper } = setup();
    const body = { period_type: 'MONTHLY', amount: 400 } as const;
    vi.mocked(categoryLimitsApi.createGroup).mockResolvedValue(
      makeGroupLimit()
    );
    const { result } = renderHook(() => useSaveLimit('hh-1'), { wrapper });
    client.setQueryData(categoryLimitsKey('hh-1'), [limit()]);

    await result.current.mutateAsync({
      target: GROUP,
      hasOpenLimit: false,
      body,
    });

    expect(categoryLimitsApi.createGroup).toHaveBeenCalledWith(
      'hh-1',
      'g1',
      body
    );
    expect(categoryLimitsApi.updateGroup).not.toHaveBeenCalled();
    expect(client.getQueryData(categoryLimitsKey('hh-1'))).toEqual([
      limit(),
      makeGroupLimit(),
    ]);
  });

  it('PUTs a group limit and replaces only that group', async () => {
    const { client, wrapper } = setup();
    client.setQueryData(categoryLimitsKey('hh-1'), [
      makeGroupLimit('g1'),
      makeGroupLimit('g2', 'Home'),
      limit(),
    ]);
    const updated = { ...makeGroupLimit('g1'), amount: 450 };
    vi.mocked(categoryLimitsApi.updateGroup).mockResolvedValue(updated);
    const { result } = renderHook(() => useSaveLimit('hh-1'), { wrapper });

    await result.current.mutateAsync({
      target: GROUP,
      hasOpenLimit: true,
      body: { period_type: 'MONTHLY', amount: 450 },
    });

    expect(categoryLimitsApi.updateGroup).toHaveBeenCalledWith('hh-1', 'g1', {
      period_type: 'MONTHLY',
      amount: 450,
    });
    expect(client.getQueryData(categoryLimitsKey('hh-1'))).toEqual([
      updated,
      makeGroupLimit('g2', 'Home'),
      limit(),
    ]);
  });

  it('saves a category limit through the category endpoints', async () => {
    const { wrapper } = setup();
    const body = { period_type: 'MONTHLY', amount: 400 } as const;
    vi.mocked(categoryLimitsApi.create).mockResolvedValue(
      limit({ id: 'l3', category_id: 'c3' })
    );
    const { result } = renderHook(() => useSaveLimit('hh-1'), { wrapper });

    await result.current.mutateAsync({
      target: { type: 'category', id: 'c3', name: 'Fun' },
      hasOpenLimit: false,
      body,
    });

    expect(categoryLimitsApi.create).toHaveBeenCalledWith('hh-1', {
      category_id: 'c3',
      ...body,
    });
    expect(categoryLimitsApi.createGroup).not.toHaveBeenCalled();
  });
});

describe('useRemoveLimit', () => {
  it('DELETEs a group limit and stores its end date', async () => {
    const { client, wrapper } = setup();
    client.setQueryData(categoryLimitsKey('hh-1'), [makeGroupLimit(), limit()]);
    const ending = { ...makeGroupLimit(), effective_to: '2026-12-01' };
    vi.mocked(categoryLimitsApi.removeGroup).mockResolvedValue(ending);
    const { result } = renderHook(() => useRemoveLimit('hh-1'), { wrapper });

    await result.current.mutateAsync(GROUP);

    expect(categoryLimitsApi.removeGroup).toHaveBeenCalledWith('hh-1', 'g1');
    expect(client.getQueryData(categoryLimitsKey('hh-1'))).toEqual([
      ending,
      limit(),
    ]);
  });
});

describe('useLimitHistoryQuery', () => {
  it('keeps versions of groups', async () => {
    const { wrapper } = setup();
    const answer = [makeGroupLimit(), limit()];
    vi.mocked(categoryLimitsApi.history).mockResolvedValue(answer);
    const { result } = renderHook(() => useLimitHistoryQuery('hh-9'), {
      wrapper,
    });
    await waitFor(() => {
      expect(result.current.data).toEqual(answer);
    });
  });
});

describe('useRefreshCategoryLimits', () => {
  const groupsKey = ['households', 'hh-1', 'category-groups'];

  it('refreshes the groups with the categories, not without', () => {
    const { client, wrapper } = setup();
    client.setQueryData(groupsKey, { groups: [], ungrouped: [] });
    const { result } = renderHook(() => useRefreshCategoryLimits('hh-1'), {
      wrapper,
    });

    result.current(false);
    expect(client.getQueryState(groupsKey)?.isInvalidated).toBe(false);

    result.current(true);
    expect(client.getQueryState(groupsKey)?.isInvalidated).toBe(true);
  });
});

describe('useSaveLimit with a category and a group of one id', () => {
  it('replaces only the group entry', async () => {
    const { client, wrapper } = setup();
    const clash = limit({ id: 'l7', category_id: 'g1', category_name: 'Same' });
    client.setQueryData(categoryLimitsKey('hh-1'), [
      clash,
      makeGroupLimit('g1'),
    ]);
    const updated = { ...makeGroupLimit('g1'), amount: 450 };
    vi.mocked(categoryLimitsApi.updateGroup).mockResolvedValue(updated);
    const { result } = renderHook(() => useSaveLimit('hh-1'), { wrapper });

    await result.current.mutateAsync({
      target: GROUP,
      hasOpenLimit: true,
      body: { period_type: 'MONTHLY', amount: 450 },
    });

    expect(client.getQueryData(categoryLimitsKey('hh-1'))).toEqual([
      clash,
      updated,
    ]);
  });
});

describe('fresh from the server (HAN-270)', () => {
  /** As in production: the cache is fresh for 5 minutes. */
  function freshClient(): {
    wrapper: (p: { children: ReactNode }) => React.JSX.Element;
  } {
    const client = new QueryClient({
      defaultOptions: { queries: { retry: false, staleTime: 5 * 60 * 1000 } },
    });
    client.setQueryData(categoryLimitsKey('hh-1'), [limit()]);
    client.setQueryData(categoryLimitHistoryKey('hh-1'), [limit()]);
    const wrapper = ({
      children,
    }: {
      children: ReactNode;
    }): React.JSX.Element => (
      <QueryClientProvider client={client}>{children}</QueryClientProvider>
    );
    return { wrapper };
  }

  const refocus = (): void => {
    act(() => {
      focusManager.setFocused(false);
      focusManager.setFocused(true);
    });
  };

  beforeEach(() => {
    vi.mocked(categoryLimitsApi.list).mockReset().mockResolvedValue([limit()]);
    vi.mocked(categoryLimitsApi.history)
      .mockReset()
      .mockResolvedValue([limit()]);
  });
  afterEach(() => {
    focusManager.setFocused();
  });

  type Hook = () => { isFetching: boolean };
  const hooks: [string, Hook, 'list' | 'history'][] = [
    ['useCategoryLimitsQuery', () => useCategoryLimitsQuery('hh-1'), 'list'],
    ['useGroupLimitQuery', () => useGroupLimitQuery('hh-1', 'g1'), 'list'],
    ['useLimitsQuery', () => useLimitsQuery('hh-1'), 'list'],
    ['useLimitHistoryQuery', () => useLimitHistoryQuery('hh-1'), 'history'],
  ];

  it.each(hooks)(
    '%s refetches on mount although the cache is fresh',
    async (_name, hook, api) => {
      const { wrapper } = freshClient();
      renderHook(hook, { wrapper });
      await waitFor(() => {
        expect(categoryLimitsApi[api]).toHaveBeenCalledTimes(1);
      });
    }
  );

  it.each(hooks)(
    '%s refetches when the tab regains focus',
    async (_name, hook, api) => {
      const { wrapper } = freshClient();
      const { result } = renderHook(hook, { wrapper });
      await waitFor(() => {
        expect(result.current.isFetching).toBe(false);
      });
      const before = vi.mocked(categoryLimitsApi[api]).mock.calls.length;
      refocus();
      await waitFor(() => {
        expect(categoryLimitsApi[api]).toHaveBeenCalledTimes(before + 1);
      });
    }
  );

  it('does not refetch while the tab is hidden', async () => {
    const { wrapper } = freshClient();
    const { result } = renderHook(() => useLimitsQuery('hh-1'), { wrapper });
    await waitFor(() => {
      expect(result.current.isFetching).toBe(false);
    });
    const before = vi.mocked(categoryLimitsApi.list).mock.calls.length;
    act(() => {
      focusManager.setFocused(false);
    });
    await new Promise((r) => setTimeout(r, 50));
    expect(categoryLimitsApi.list).toHaveBeenCalledTimes(before);
  });

  it('one request for two observers mounted together', async () => {
    const { wrapper } = freshClient();
    renderHook(() => [useLimitsQuery('hh-1'), useCategoryLimitsQuery('hh-1')], {
      wrapper,
    });
    await waitFor(() => {
      expect(categoryLimitsApi.list).toHaveBeenCalledTimes(1);
    });
  });

  it('keeps the cached limits when the refetch fails', async () => {
    vi.mocked(categoryLimitsApi.list).mockRejectedValue(new Error('offline'));
    const { wrapper } = freshClient();
    const { result } = renderHook(() => useLimitsQuery('hh-1'), { wrapper });
    await waitFor(() => {
      expect(categoryLimitsApi.list).toHaveBeenCalledTimes(1);
    });
    await waitFor(() => {
      expect(result.current.isFetching).toBe(false);
    });
    expect(result.current.data).toEqual([limit()]);
  });
});
