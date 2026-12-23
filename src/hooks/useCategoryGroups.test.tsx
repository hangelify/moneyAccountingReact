import type { ReactNode } from 'react';
import { afterEach, beforeEach, describe, it, expect, vi } from 'vitest';
import {
  act,
  renderHook,
  waitFor,
  type RenderHookResult,
} from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { billsApi } from '@/api/bills';
import type { ConfirmedBillsFilters } from '@/api/buildBillsQueryParams';
import { categoryGroupsApi } from '@/api/categoryGroups';
import { ApiError } from '@/auth/apiError';
import { freshQueryClient, refocus, resetFocus } from '@/test/freshServer';
import { HouseholdTestProvider } from '@/test/household';
import type { BillDetailResponseDto } from '@/types/bills';
import type { BillsByGroupResponse } from '@/types/billsSlice';
import { useBillDetail } from './useBillDetail';
import {
  useCategoryGroupsQuery,
  useMoveCategory,
  useRemoveCategoryGroup,
  useSaveCategoryGroup,
} from './useCategoryGroups';
import { useConfirmedBills } from './useConfirmedBills';

vi.mock('@/api/bills', () => ({
  billsApi: { detail: vi.fn(), listByGroup: vi.fn() },
}));

vi.mock('@/api/categoryGroups', () => ({
  categoryGroupsApi: {
    list: vi.fn(),
    update: vi.fn(),
    remove: vi.fn(),
    assignCategories: vi.fn(),
  },
}));

const HID = 'hh-1';
const BILL_KEY = ['households', HID, 'bill', 'b1'];

/** Bill b1 with one line, in the named group. */
const bill = (groupName: string): BillDetailResponseDto => ({
  id: 'b1',
  bill_date: '2026-12-01',
  total_amount: 5,
  amount_mismatch: false,
  created_at: '2026-12-01T00:00:00Z',
  items: [
    {
      id: 'i1',
      raw_name: 'Bread',
      sub_category: null,
      category: { id: 'c1', name: 'Bread' },
      group: { id: `g-${groupName}`, name: groupName, manual: false },
      product_count: 1,
      amount: 5,
      product_weight: null,
    },
  ],
});

const PERIOD = { period_type: 'MONTHLY', date: '2026-12-01' } as const;
const GROUP_FILTERS: ConfirmedBillsFilters = {
  date_from: null,
  date_to: null,
  market_names: [],
  amount_min: null,
  amount_max: null,
  currency: null,
  include_duplicates: false,
  slice: { kind: 'group', id: 'g1', category: null, period: PERIOD },
};

const groupBills = (total: number): BillsByGroupResponse => ({
  data: [],
  meta: { total: 0, page: 1, limit: 20, total_pages: 0 },
  group: { id: 'g1', name: 'Pets' },
  category: null,
  period_type: 'MONTHLY',
  start: '2026-12-01',
  end: '2026-12-31',
  group_total: total,
  household_currency: 'EUR',
  unconverted_lines: 0,
});

const groupName = (
  data: BillDetailResponseDto | undefined
): string | undefined => data?.items[0]?.group?.name;

interface Groups {
  remove: ReturnType<typeof useRemoveCategoryGroup>;
  move: ReturnType<typeof useMoveCategory>;
  save: ReturnType<typeof useSaveCategoryGroup>;
}

type BillView = RenderHookResult<ReturnType<typeof useBillDetail>, unknown> & {
  seen: (string | undefined)[];
};

interface Setup {
  client: QueryClient;
  wrapper: (p: { children: ReactNode }) => React.JSX.Element;
  openBill: () => BillView;
  visitBill: () => Promise<void>;
  groups: () => RenderHookResult<Groups, unknown>;
}

function setup(): Setup {
  // The app's staleTime: without it every mount would refetch anyway.
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false, staleTime: 5 * 60 * 1000 } },
  });
  const wrapper = ({
    children,
  }: {
    children: ReactNode;
  }): React.JSX.Element => (
    <QueryClientProvider client={client}>
      <HouseholdTestProvider>{children}</HouseholdTestProvider>
    </QueryClientProvider>
  );
  /** Opens the bill; `seen` collects the group name of every render. */
  const openBill = (): BillView => {
    const seen: (string | undefined)[] = [];
    const view = renderHook(
      () => {
        const query = useBillDetail('b1');
        seen.push(groupName(query.data));
        return query;
      },
      { wrapper }
    );
    return { ...view, seen };
  };
  const visitBill = async (): Promise<void> => {
    const view = openBill();
    await waitFor(() => expect(view.result.current.isSuccess).toBe(true));
    view.unmount();
  };
  const groups = (): RenderHookResult<Groups, unknown> =>
    renderHook(
      () => ({
        remove: useRemoveCategoryGroup(HID),
        move: useMoveCategory(HID),
        save: useSaveCategoryGroup(HID),
      }),
      { wrapper }
    );
  return { client, wrapper, openBill, visitBill, groups };
}

const move = (groups: { current: Groups }): Promise<unknown> =>
  groups.current.move.mutateAsync({
    category: { id: 'c1', name: 'Bread' },
    from: 'g1',
    to: 'g2',
  });

const CHANGES: [string, (groups: { current: Groups }) => Promise<unknown>][] = [
  ['a deleted group', (g) => g.current.remove.mutateAsync('g1')],
  ['a moved category', move],
  [
    'a renamed group',
    (g) => g.current.save.mutateAsync({ id: 'g1', name: 'Groceries' }),
  ],
];

/** The next delete waits; the returned function lets the server answer it. */
function pendingRemove(): () => void {
  let answer = (): void => undefined;
  vi.mocked(categoryGroupsApi.remove).mockReturnValue(
    new Promise((resolve) => {
      answer = resolve;
    })
  );
  return () => answer();
}

describe('bills after category groups change', () => {
  beforeEach(() => {
    vi.resetAllMocks();
    vi.mocked(categoryGroupsApi.list).mockResolvedValue({
      groups: [],
      ungrouped: [],
    });
    vi.mocked(categoryGroupsApi.remove).mockResolvedValue(undefined);
    vi.mocked(categoryGroupsApi.assignCategories).mockResolvedValue(undefined);
    vi.mocked(categoryGroupsApi.update).mockResolvedValue({
      id: 'g1',
      name: 'Groceries',
      sort_order: 0,
      template_key: null,
      created_at: '2026-12-10T00:00:00Z',
      updated_at: '2026-12-10T00:00:00Z',
    });
    vi.mocked(billsApi.detail)
      .mockResolvedValueOnce(bill('Pets'))
      .mockResolvedValue(bill('Groceries'));
  });

  it.each(CHANGES)(
    'a reopened bill never shows the old group after %s',
    async (_name, change) => {
      const { openBill, visitBill, groups } = setup();
      await visitBill();
      const { result } = groups();
      await act(() => change(result));

      const reopened = openBill();
      await waitFor(() =>
        expect(groupName(reopened.result.current.data)).toBe('Groceries')
      );
      expect(reopened.seen).not.toContain('Pets');
    }
  );

  it('loads the bills of a group anew after a category moves', async () => {
    vi.mocked(billsApi.listByGroup)
      .mockResolvedValueOnce(groupBills(5))
      .mockResolvedValue(groupBills(0));
    const { wrapper, groups } = setup();
    const openList = (): RenderHookResult<
      ReturnType<typeof useConfirmedBills>,
      unknown
    > => renderHook(() => useConfirmedBills(GROUP_FILTERS, 1, 20), { wrapper });
    const first = openList();
    await waitFor(() => expect(first.result.current.isSuccess).toBe(true));
    first.unmount();
    const { result } = groups();
    await act(() => move(result));

    const reopened = openList();
    expect(reopened.result.current.data).toBeUndefined();
    await waitFor(() =>
      expect(reopened.result.current.data).toMatchObject({ group_total: 0 })
    );
    expect(billsApi.listByGroup).toHaveBeenCalledTimes(2);
  });

  it('keeps an open bill on screen while it refetches', async () => {
    const { openBill, groups } = setup();
    const open = openBill();
    await waitFor(() => expect(open.result.current.isSuccess).toBe(true));
    open.seen.length = 0;
    const { result } = groups();
    await act(() => result.current.remove.mutateAsync('g1'));

    await waitFor(() =>
      expect(groupName(open.result.current.data)).toBe('Groceries')
    );
    expect(open.seen).not.toContain(undefined);
  });

  it('refetches a bill opened while the group is being deleted', async () => {
    const answer = pendingRemove();
    const { openBill, groups } = setup();
    const { result } = groups();
    act(() => result.current.remove.mutate('g1'));
    const open = openBill();
    await waitFor(() =>
      expect(groupName(open.result.current.data)).toBe('Pets')
    );

    act(() => answer());
    await waitFor(() =>
      expect(groupName(open.result.current.data)).toBe('Groceries')
    );
  });

  it('refetches a bill whose first load is still on its way', async () => {
    let answerOld = (): void => undefined;
    vi.mocked(billsApi.detail)
      .mockReset()
      .mockReturnValueOnce(
        new Promise((resolve) => {
          answerOld = () => resolve(bill('Pets'));
        })
      )
      .mockResolvedValue(bill('Groceries'));
    const { openBill, groups } = setup();
    const open = openBill();
    const { result } = groups();
    await act(() => result.current.remove.mutateAsync('g1'));
    act(() => answerOld());

    await waitFor(() =>
      expect(groupName(open.result.current.data)).toBe('Groceries')
    );
    expect(open.seen).not.toContain('Pets');
  });

  it('drops the bill even when the dialog closed before the answer', async () => {
    const answer = pendingRemove();
    const { client, visitBill, groups } = setup();
    await visitBill();
    const dialog = groups();
    act(() => dialog.result.current.remove.mutate('g1'));
    dialog.unmount();
    expect(client.getQueryData(BILL_KEY)).toBeDefined();

    answer();
    await waitFor(() => expect(client.getQueryData(BILL_KEY)).toBeUndefined());
  });

  it('drops the bill when somebody else has deleted the group', async () => {
    vi.mocked(categoryGroupsApi.remove).mockRejectedValue(
      new ApiError(404, {})
    );
    const { client, visitBill, groups } = setup();
    await visitBill();
    const { result } = groups();
    act(() => result.current.remove.mutate('g1'));
    await waitFor(() => expect(result.current.remove.isError).toBe(true));
    expect(client.getQueryData(BILL_KEY)).toBeUndefined();
  });

  it('keeps the bill when the change fails', async () => {
    vi.mocked(categoryGroupsApi.remove).mockRejectedValue(
      new ApiError(500, {})
    );
    const { client, visitBill, groups } = setup();
    await visitBill();
    const { result } = groups();
    act(() => result.current.remove.mutate('g1'));
    await waitFor(() => expect(result.current.remove.isError).toBe(true));
    expect(client.getQueryData(BILL_KEY)).toBeDefined();
    expect(billsApi.detail).toHaveBeenCalledTimes(1);
  });

  it('keeps the loaded bill in the cache when its refetch fails', async () => {
    vi.mocked(billsApi.detail)
      .mockReset()
      .mockResolvedValueOnce(bill('Pets'))
      .mockRejectedValue(new ApiError(500, {}));
    const { openBill, groups } = setup();
    const open = openBill();
    await waitFor(() => expect(open.result.current.isSuccess).toBe(true));
    const { result } = groups();
    await act(() => result.current.remove.mutateAsync('g1'));

    await waitFor(() => expect(open.result.current.isError).toBe(true));
    expect(groupName(open.result.current.data)).toBe('Pets');
  });

  it('leaves the bills of another budget alone', async () => {
    const { client, groups } = setup();
    const other = ['households', 'hh-2', 'bill', 'b1'];
    client.setQueryData(other, bill('Pets'));
    const { result } = groups();
    await act(() => result.current.remove.mutateAsync('g1'));
    expect(client.getQueryData(other)).toBeDefined();
    expect(client.getQueryState(other)?.isInvalidated).toBe(false);
  });
});

describe('useCategoryGroupsQuery fresh from the server (HAN-270)', () => {
  const GROUPS_KEY = ['households', HID, 'category-groups'];

  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(categoryGroupsApi.list).mockResolvedValue({
      groups: [],
      ungrouped: [],
    });
  });
  afterEach(resetFocus);

  function render(): RenderHookResult<{ isFetching: boolean }, unknown> {
    const client = freshQueryClient();
    client.setQueryData(GROUPS_KEY, { groups: [], ungrouped: [] });
    const wrapper = ({
      children,
    }: {
      children: ReactNode;
    }): React.JSX.Element => (
      <QueryClientProvider client={client}>{children}</QueryClientProvider>
    );
    return renderHook(() => useCategoryGroupsQuery(HID), { wrapper });
  }

  it('refetches on mount although the cache is fresh', async () => {
    render();
    await waitFor(() => {
      expect(categoryGroupsApi.list).toHaveBeenCalledTimes(1);
    });
  });

  it('refetches when the tab regains focus', async () => {
    const { result } = render();
    await waitFor(() => {
      expect(result.current.isFetching).toBe(false);
    });
    const before = vi.mocked(categoryGroupsApi.list).mock.calls.length;
    refocus();
    await waitFor(() => {
      expect(categoryGroupsApi.list).toHaveBeenCalledTimes(before + 1);
    });
  });
});
