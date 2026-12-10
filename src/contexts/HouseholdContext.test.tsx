import { useEffect } from 'react';
import type * as UseToastModule from '@/components/ui/use-toast';
import { describe, it, expect, beforeEach, vi } from 'vitest';
import { render, screen, waitFor, act } from '@testing-library/react';
import {
  QueryClient,
  QueryClientProvider,
  useMutation,
  useQuery,
} from '@tanstack/react-query';
import {
  HouseholdProvider,
  OWN_FORBIDDEN_META,
  useHouseholds,
} from './HouseholdContext';
import { householdsApi } from '@/api/households';
import { ApiError } from '@/auth/apiError';
import { toast } from '@/components/ui/use-toast';
import { Toaster } from '@/components/ui/toaster';
import { TEST_HOUSEHOLDS } from '@/test/household';
import type { Household } from '@/types/households';
import { useTrackedBatches } from '@/hooks/useBillBatch';
import { billsApi } from '@/api/bills';
import {
  useBillBatchStore,
  __resetBillBatchStore,
} from '@/stores/billBatchStore';
import '@/i18n';

const auth = { isAuthenticated: true };
vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({ isAuthenticated: auth.isAuthenticated }),
}));

vi.mock('@/api/households', () => ({
  householdsApi: { list: vi.fn() },
}));

vi.mock('@/components/ui/use-toast', async (importOriginal) => {
  const actual = await importOriginal<typeof UseToastModule>();
  return { ...actual, toast: vi.fn(actual.toast) };
});

const list = vi.mocked(householdsApi.list);
const [first, second] = TEST_HOUSEHOLDS as [Household, Household];
const toastSpy = vi.mocked(toast);
const forbidden = (): ApiError =>
  new ApiError(403, null, {}, 'Forbidden', { url: '/households/hh-1/x' });

function Mutator({
  explicit,
  own = false,
}: {
  explicit: boolean;
  own?: boolean;
}): null {
  const { handleForbidden } = useHouseholds();
  const m = useMutation({
    mutationFn: () => Promise.reject(forbidden()),
    ...(explicit && { onError: (e: unknown) => handleForbidden(e) }),
    ...(own && { meta: OWN_FORBIDDEN_META }),
  });
  useEffect(() => {
    m.mutate();
    // eslint-disable-next-line react-hooks/exhaustive-deps -- fire the mutation once on mount
  }, []);
  return null;
}

const ctx: { current: ReturnType<typeof useHouseholds> | null } = {
  current: null,
};

function Probe(): React.JSX.Element {
  const value = useHouseholds();
  useEffect(() => {
    ctx.current = value;
  });
  return (
    <div>
      <span data-testid="status">{value.status}</span>
      <span data-testid="active">{value.activeHousehold?.id ?? ''}</span>
    </div>
  );
}

function Forbidden({ name }: { name: string }): null {
  useQuery({
    queryKey: ['households', 'hh-1', name],
    queryFn: () =>
      Promise.reject(
        new ApiError(403, null, {}, 'Forbidden', { url: '/households/hh-1/x' })
      ),
    retry: false,
  });
  return null;
}

function OwnForbiddenQuery(): null {
  useQuery({
    queryKey: ['households', 'hh-1', 'own'],
    queryFn: () => Promise.reject(forbidden()),
    retry: false,
    meta: OWN_FORBIDDEN_META,
  });
  return null;
}

function TrackedBatches(): React.JSX.Element {
  const tracked = useTrackedBatches('hh-1');
  return (
    <span data-testid="batch-error">
      {String(tracked[0]?.query.isError ?? false)}
    </span>
  );
}

// Renders once the list query's refetch error reaches its observers.
function ListError(): React.JSX.Element {
  const { isError } = useQuery({
    queryKey: ['households'],
    queryFn: householdsApi.list,
    enabled: false,
  });
  return <span data-testid="list-error">{String(isError)}</span>;
}

const makeClient = () =>
  new QueryClient({
    defaultOptions: { queries: { retry: false, staleTime: Infinity } },
  });

const tree = (client: QueryClient, extra?: React.ReactNode) => (
  <QueryClientProvider client={client}>
    <HouseholdProvider>
      <Probe />
      {extra}
      <Toaster />
    </HouseholdProvider>
  </QueryClientProvider>
);

const status = () => screen.getByTestId('status').textContent;
const active = () => screen.getByTestId('active').textContent;

describe('HouseholdProvider', () => {
  beforeEach(() => {
    auth.isAuthenticated = true;
    localStorage.clear();
    list.mockReset();
    list.mockResolvedValue(TEST_HOUSEHOLDS);
    toastSpy.mockClear();
  });

  it('does not fetch while signed out', () => {
    auth.isAuthenticated = false;
    render(tree(makeClient()));
    expect(list).not.toHaveBeenCalled();
    expect(status()).toBe('idle');
  });

  it('picks the remembered household when present', async () => {
    localStorage.setItem('activeHouseholdId', 'hh-2');
    render(tree(makeClient()));
    await waitFor(() => expect(active()).toBe('hh-2'));
    expect(status()).toBe('ready');
  });

  it('re-validates a stale remembered id', async () => {
    localStorage.setItem('activeHouseholdId', 'gone');
    render(tree(makeClient()));
    await waitFor(() => expect(active()).toBe('hh-1'));
    await waitFor(() =>
      expect(localStorage.getItem('activeHouseholdId')).toBe('hh-1')
    );
  });

  it('setActiveHouseholdId ignores unknown ids', async () => {
    render(tree(makeClient()));
    await waitFor(() => expect(active()).toBe('hh-1'));
    act(() => ctx.current?.setActiveHouseholdId('nope'));
    expect(active()).toBe('hh-1');
    act(() => ctx.current?.setActiveHouseholdId('hh-2'));
    expect(active()).toBe('hh-2');
    expect(localStorage.getItem('activeHouseholdId')).toBe('hh-2');
  });

  it('clears the remembered id on sign-out', async () => {
    const client = makeClient();
    const { rerender } = render(tree(client));
    await waitFor(() => expect(active()).toBe('hh-1'));
    act(() => ctx.current?.setActiveHouseholdId('hh-2'));
    expect(localStorage.getItem('activeHouseholdId')).toBe('hh-2');

    auth.isAuthenticated = false;
    rerender(tree(client));
    await waitFor(() => expect(status()).toBe('idle'));
    expect(localStorage.getItem('activeHouseholdId')).toBeNull();
    expect(client.getQueryData(['households'])).toBeUndefined();
  });

  it('reports empty and error statuses', async () => {
    list.mockResolvedValue([]);
    const first = render(tree(makeClient()));
    await waitFor(() => expect(status()).toBe('empty'));
    first.unmount();

    list.mockRejectedValue(new ApiError(500, null, {}, 'boom'));
    render(tree(makeClient()));
    await waitFor(() => expect(status()).toBe('error'));
  });

  it('keeps cached households when a refetch fails', async () => {
    localStorage.setItem('activeHouseholdId', 'hh-2');
    render(tree(makeClient(), <ListError />));
    await waitFor(() => expect(active()).toBe('hh-2'));

    list.mockRejectedValue(new ApiError(500, null, {}, 'boom'));
    await act(async () => {
      await ctx.current?.refetch();
    });

    await waitFor(() =>
      expect(screen.getByTestId('list-error').textContent).toBe('true')
    );
    expect(status()).toBe('ready');
    expect(active()).toBe('hh-2');
  });

  it('handleForbidden refetches once for parallel 403s', async () => {
    render(
      tree(
        makeClient(),
        <>
          <Forbidden name="x" />
          <Forbidden name="y" />
        </>
      )
    );
    await screen.findByText('You no longer have access to this budget.');
    expect(list).toHaveBeenCalledTimes(2);
    expect(
      screen.getAllByText('You no longer have access to this budget.')
    ).toHaveLength(1);
  });

  it('activates the copy of a remembered budget and toasts once', async () => {
    localStorage.setItem('activeHouseholdId', 'hh-old');
    const copy = {
      ...second,
      id: 'hh-copy',
      name: 'Family',
      copied_from: 'hh-old',
    };
    list.mockResolvedValue([first, copy]);
    render(tree(makeClient()));
    await waitFor(() => expect(active()).toBe('hh-copy'));
    await waitFor(() =>
      expect(localStorage.getItem('activeHouseholdId')).toBe('hh-copy')
    );
    const text = 'The owner deleted “Family”. You now have your own copy.';
    expect(await screen.findByText(text)).toBeInTheDocument();
    await act(() => ctx.current?.refetch());
    expect(toastSpy).toHaveBeenCalledTimes(1);
    expect(active()).toBe('hh-copy');
  });

  it('a 403 on a budget replaced by a copy toasts the copy, not access lost', async () => {
    const copy = {
      ...first,
      id: 'hh-copy',
      name: 'Family',
      copied_from: 'hh-1',
    };
    list
      .mockResolvedValueOnce(TEST_HOUSEHOLDS)
      .mockResolvedValue([second, copy]);
    const client = makeClient();
    const { rerender } = render(tree(client));
    await waitFor(() => expect(active()).toBe('hh-1'));
    rerender(
      tree(
        client,
        <>
          <Forbidden name="x" />
          <Forbidden name="y" />
        </>
      )
    );
    await screen.findByText(
      'The owner deleted “Family”. You now have your own copy.'
    );
    await waitFor(() => expect(active()).toBe('hh-copy'));
    expect(toastSpy).toHaveBeenCalledTimes(1);
    expect(
      screen.queryByText('You no longer have access to this budget.')
    ).not.toBeInTheDocument();
  });

  it('a late 403 for the replaced budget does not say access lost', async () => {
    const copy = {
      ...first,
      id: 'hh-copy',
      name: 'Family',
      copied_from: 'hh-1',
    };
    list
      .mockResolvedValueOnce(TEST_HOUSEHOLDS)
      .mockResolvedValue([second, copy]);
    const client = makeClient();
    const { rerender } = render(tree(client));
    await waitFor(() => expect(active()).toBe('hh-1'));
    rerender(tree(client, <Forbidden name="x" />));
    await waitFor(() => expect(active()).toBe('hh-copy'));
    rerender(
      tree(
        client,
        <>
          <Forbidden name="x" />
          <Forbidden name="late" />
        </>
      )
    );
    await waitFor(() => expect(list).toHaveBeenCalledTimes(3));
    await act(() => Promise.resolve());
    expect(
      screen.queryByText('You no longer have access to this budget.')
    ).not.toBeInTheDocument();
    expect(toastSpy).toHaveBeenCalledTimes(1);
  });

  it('ignores a 403 on the households list query itself', async () => {
    list.mockRejectedValue(
      new ApiError(403, null, {}, 'Forbidden', { url: '/households' })
    );
    render(tree(makeClient()));
    await waitFor(() => expect(status()).toBe('error'));
    expect(list).toHaveBeenCalledTimes(1);
    expect(toastSpy).not.toHaveBeenCalled();
  });

  it('handles a household 403 from a mutation once', async () => {
    render(tree(makeClient(), <Mutator explicit={false} />));
    await waitFor(() => expect(toastSpy).toHaveBeenCalledTimes(1));
    expect(list).toHaveBeenCalledTimes(2);
  });

  it('ignores a 403 from a mutation that handles it itself', async () => {
    render(tree(makeClient(), <Mutator explicit={false} own />));
    await waitFor(() => expect(status()).toBe('ready'));
    await new Promise((r) => setTimeout(r, 50));
    expect(toastSpy).not.toHaveBeenCalled();
    expect(list).toHaveBeenCalledTimes(1);
  });

  it('ignores a 403 from a query that handles it itself', async () => {
    render(tree(makeClient(), <OwnForbiddenQuery />));
    await waitFor(() => expect(status()).toBe('ready'));
    await new Promise((r) => setTimeout(r, 50));
    expect(toastSpy).not.toHaveBeenCalled();
    expect(list).toHaveBeenCalledTimes(1);
  });

  it('a 403 on a tracked batch GET does not start the access-lost flow', async () => {
    __resetBillBatchStore();
    useBillBatchStore.setState({
      batches: [
        {
          batchId: 'b1',
          hid: 'hh-1',
          createdAt: '2026-11-03T10:00:00Z',
          thumbnails: {},
          waiting: [],
          unseen: false,
          viewed: [],
        },
      ],
    });
    const api = vi.spyOn(billsApi, 'batch').mockRejectedValue(forbidden());
    try {
      render(tree(makeClient(), <TrackedBatches />));
      await waitFor(() =>
        expect(screen.getByTestId('batch-error').textContent).toBe('true')
      );
      await new Promise((r) => setTimeout(r, 50));
      expect(api).toHaveBeenCalledWith('hh-1', 'b1');
      expect(toastSpy).not.toHaveBeenCalled();
      expect(list).toHaveBeenCalledTimes(1);
    } finally {
      api.mockRestore();
      __resetBillBatchStore();
    }
  });

  it('dedupes an explicit onError call and the central hook', async () => {
    render(tree(makeClient(), <Mutator explicit />));
    await waitFor(() => expect(toastSpy).toHaveBeenCalledTimes(1));
    await new Promise((r) => setTimeout(r, 50));
    expect(toastSpy).toHaveBeenCalledTimes(1);
    expect(list).toHaveBeenCalledTimes(2);
  });
});
