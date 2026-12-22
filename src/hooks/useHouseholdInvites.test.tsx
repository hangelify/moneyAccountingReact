import type { ReactNode } from 'react';
import { describe, it, expect, vi } from 'vitest';
import { renderHook, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { householdsApi } from '@/api/households';
import {
  invitesKey,
  useAcceptInvite,
  useCreateInvite,
  useInvites,
  useRevokeInvite,
} from './useHouseholdInvites';
import { ApiError } from '@/auth/apiError';

vi.mock('@/api/households', () => ({
  householdsApi: {
    listInvites: vi.fn(),
    createInvite: vi.fn(),
    revokeInvite: vi.fn(),
    acceptInvite: vi.fn(),
  },
}));

function setup(): {
  client: QueryClient;
  wrapper: ({ children }: { children: ReactNode }) => React.JSX.Element;
} {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  const wrapper = ({
    children,
  }: {
    children: ReactNode;
  }): React.JSX.Element => (
    <QueryClientProvider client={client}>{children}</QueryClientProvider>
  );
  return { client, wrapper };
}

describe('invite hooks', () => {
  it('useInvites loads only while enabled', async () => {
    const { wrapper } = setup();
    vi.mocked(householdsApi.listInvites).mockResolvedValue([]);
    const off = renderHook(() => useInvites('hh-1', false), { wrapper });
    expect(off.result.current.fetchStatus).toBe('idle');
    expect(householdsApi.listInvites).not.toHaveBeenCalled();
    const on = renderHook(() => useInvites('hh-1', true), { wrapper });
    await waitFor(() => {
      expect(on.result.current.data).toEqual([]);
    });
    expect(householdsApi.listInvites).toHaveBeenCalledWith('hh-1');
  });

  it('useCreateInvite refetches the invite list', async () => {
    const { client, wrapper } = setup();
    const created = {
      token: 't',
      invite_url: 'https://x/invite/t',
      expires_at: '2026-12-17T00:00:00Z',
    };
    vi.mocked(householdsApi.createInvite).mockResolvedValue(created);
    const invalidate = vi.spyOn(client, 'invalidateQueries');
    const { result } = renderHook(() => useCreateInvite('hh-1'), { wrapper });
    await expect(result.current.mutateAsync('a@b.c')).resolves.toEqual(created);
    expect(householdsApi.createInvite).toHaveBeenCalledWith('hh-1', 'a@b.c');
    expect(invalidate).toHaveBeenCalledWith({ queryKey: invitesKey('hh-1') });
  });

  it('useRevokeInvite refetches the list even when the invite is already gone', async () => {
    const { client, wrapper } = setup();
    vi.mocked(householdsApi.revokeInvite).mockRejectedValue(
      new ApiError(409, {})
    );
    const invalidate = vi.spyOn(client, 'invalidateQueries');
    const { result } = renderHook(() => useRevokeInvite('hh-1'), { wrapper });
    await expect(result.current.mutateAsync('i-1')).rejects.toBeInstanceOf(
      ApiError
    );
    expect(householdsApi.revokeInvite).toHaveBeenCalledWith('hh-1', 'i-1');
    expect(invalidate).toHaveBeenCalledWith({ queryKey: invitesKey('hh-1') });
  });

  it('useAcceptInvite posts the token', async () => {
    const { wrapper } = setup();
    vi.mocked(householdsApi.acceptInvite).mockResolvedValue(undefined);
    const { result } = renderHook(() => useAcceptInvite(), { wrapper });
    await result.current.mutateAsync('t1');
    expect(householdsApi.acceptInvite).toHaveBeenCalledWith('t1');
  });
});
