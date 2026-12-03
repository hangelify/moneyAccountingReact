import type { ReactNode } from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { renderHook, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { householdsApi } from '@/api/households';
import { useHouseholdDetail } from './useHouseholdDetail';

vi.mock('@/api/households', () => ({ householdsApi: { get: vi.fn() } }));

const get = vi.mocked(householdsApi.get);

function wrapper({ children }: { children: ReactNode }): React.JSX.Element {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  return <QueryClientProvider client={client}>{children}</QueryClientProvider>;
}

describe('useHouseholdDetail', () => {
  beforeEach(() => {
    get.mockReset();
  });

  it('does not fetch while disabled', () => {
    renderHook(() => useHouseholdDetail('hh-1', false), { wrapper });
    expect(get).not.toHaveBeenCalled();
  });

  it('fetches once enabled', async () => {
    const detail = { id: 'hh-1', members: [] };
    get.mockResolvedValue(detail as never);
    const { result } = renderHook(() => useHouseholdDetail('hh-1', true), {
      wrapper,
    });
    await waitFor(() => expect(result.current.data).toEqual(detail));
    expect(get).toHaveBeenCalledWith('hh-1');
  });

  it('refetches on open even when cached, so the name is current', async () => {
    const client = new QueryClient({
      defaultOptions: { queries: { retry: false, staleTime: Infinity } },
    });
    client.setQueryData(['households', 'hh-1', 'detail'], { members: [] });
    get.mockResolvedValue({ id: 'hh-1', members: [] } as never);
    renderHook(() => useHouseholdDetail('hh-1', true), {
      wrapper: ({ children }: { children: ReactNode }) => (
        <QueryClientProvider client={client}>{children}</QueryClientProvider>
      ),
    });
    await waitFor(() => expect(get).toHaveBeenCalledWith('hh-1'));
  });
});
