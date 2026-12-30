import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { StrictMode, useEffect, type ReactElement } from 'react';
import { render, screen, act, waitFor } from '@testing-library/react';
import { MemoryRouter, Routes, Route, useLocation } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { AuthProvider, useAuth } from './AuthContext';
import { tokenStorage } from '@/auth/tokenStorage';
import { ApiError } from '@/auth/apiError';
import {
  AUTH_LOGOUT_EVENT,
  AUTH_TOKEN_EVENT,
  refreshAccessToken,
} from '@/auth/apiClient';
import type * as ApiClientModule from '@/auth/apiClient';
import { authApi } from '@/api/auth';
import { toast } from '@/components/ui/use-toast';
import type { UserProfileDto } from '@/types/auth';
import '@/i18n';

vi.mock('@/api/auth', () => ({
  authApi: {
    login: vi.fn(),
    register: vi.fn(),
    refresh: vi.fn(),
    logout: vi.fn(),
    revoke: vi.fn(),
    me: vi.fn(),
  },
}));

// Keep the real AUTH_* constants and signOut; only refresh is controlled.
vi.mock('@/auth/apiClient', async (importOriginal) => {
  const actual = await importOriginal<typeof ApiClientModule>();
  return { ...actual, refreshAccessToken: vi.fn() };
});

vi.mock('@/components/ui/use-toast', () => ({
  toast: vi.fn(),
  useToast: vi.fn(),
}));

const refreshMock = vi.mocked(refreshAccessToken);
const api = vi.mocked(authApi);
const toastMock = vi.mocked(toast);

const profile: UserProfileDto = {
  id: '1',
  email: 'a@b.c',
  email_verified: true,
  first_name: 'A',
  currency: 'USD',
  created_at: '2026-01-01T00:00:00Z',
  updated_at: '2026-01-01T00:00:00Z',
};

const tokens = {
  access_token: 'at',
  expires_in: 900,
  token_type: 'Bearer',
} as const;

type Auth = ReturnType<typeof useAuth>;
const authHolder: { current: Auth | null } = { current: null };

function getAuth(): Auth {
  if (!authHolder.current) throw new Error('AuthProvider not rendered');
  return authHolder.current;
}

function Capture(): null {
  const auth = useAuth();
  useEffect(() => {
    authHolder.current = auth;
  });
  return null;
}

function Probe(): ReactElement {
  const { user } = useAuth();
  if (user === undefined) return <div>loading</div>;
  if (user === null) return <div>logged-out</div>;
  return <div>hello {user.first_name}</div>;
}

function PathProbe(): ReactElement {
  const { pathname } = useLocation();
  return <div data-testid="path">{pathname}</div>;
}

function renderAuth(opts: { strict?: boolean; path?: string } = {}): {
  queryClient: QueryClient;
} {
  const queryClient = new QueryClient();
  const tree = (
    <MemoryRouter initialEntries={[opts.path ?? '/dashboard']}>
      <QueryClientProvider client={queryClient}>
        <AuthProvider>
          <Capture />
          <PathProbe />
          <Routes>
            <Route path="/login" element={<div>login-page</div>} />
            <Route path="*" element={<Probe />} />
          </Routes>
        </AuthProvider>
      </QueryClientProvider>
    </MemoryRouter>
  );
  render(opts.strict ? <StrictMode>{tree}</StrictMode> : tree);
  return { queryClient };
}

async function renderSignedIn(
  opts: { path?: string } = {}
): Promise<{ queryClient: QueryClient }> {
  refreshMock.mockResolvedValue(undefined);
  api.me.mockResolvedValue(profile);
  const r = renderAuth(opts);
  expect(await screen.findByText('hello A')).toBeInTheDocument();
  return r;
}

async function renderSignedOut(): Promise<{ queryClient: QueryClient }> {
  refreshMock.mockRejectedValue(new ApiError(401, undefined, {}, 'nope'));
  const r = renderAuth();
  expect(await screen.findByText('logged-out')).toBeInTheDocument();
  return r;
}

beforeEach(() => {
  vi.clearAllMocks();
  authHolder.current = null;
});

afterEach(() => {
  tokenStorage.clear({ broadcast: false });
});

describe('AuthProvider startup', () => {
  it('startup always refreshes then loads me', async () => {
    await renderSignedIn();
    expect(refreshMock).toHaveBeenCalledTimes(1);
    expect(api.me).toHaveBeenCalledTimes(1);
    const [refreshOrder = Infinity] = refreshMock.mock.invocationCallOrder;
    const [meOrder = -Infinity] = api.me.mock.invocationCallOrder;
    expect(refreshOrder).toBeLessThan(meOrder);
  });

  it('startup refresh 401 → logged-out, no toast', async () => {
    await renderSignedOut();
    expect(api.me).not.toHaveBeenCalled();
    expect(toastMock).not.toHaveBeenCalled();
  });

  it('StrictMode double mount → one refresh, first me sets the user, a later failure does not undo it', async () => {
    // The real refreshAccessToken is single-flight: both mounts share one
    // in-flight promise (one network refresh).
    let resolveRefresh!: () => void;
    const shared = new Promise<void>((res) => {
      resolveRefresh = res;
    });
    refreshMock.mockReturnValue(shared);
    // First mount's chain gets the profile; the remounted chain's me fails.
    // A per-effect `cancelled` flag would drop the first result and let the
    // failure sign the user out.
    api.me
      .mockResolvedValueOnce(profile)
      .mockRejectedValueOnce(new ApiError(500, undefined, {}, 'boom'));

    renderAuth({ strict: true });
    expect(screen.getByText('loading')).toBeInTheDocument();
    expect(refreshMock).toHaveBeenCalledTimes(2);

    await act(async () => {
      resolveRefresh();
      await shared;
    });
    expect(await screen.findByText('hello A')).toBeInTheDocument();
    expect(api.me).toHaveBeenCalledTimes(2);
    expect(screen.queryByText('logged-out')).not.toBeInTheDocument();
    expect(getAuth().user).toEqual(profile);
  });
});

describe('AuthProvider startup failures', () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  const pass = (ms: number): Promise<void> =>
    act(async () => {
      await vi.advanceTimersByTimeAsync(ms);
    });

  it.each([
    ['429', new ApiError(429, undefined, {}, 'slow down')],
    ['503', new ApiError(503, undefined, {}, 'down')],
    ['network error', new ApiError(undefined, undefined, {}, 'net')],
  ])('refresh %s → the session stays undecided', async (_name, error) => {
    refreshMock.mockRejectedValue(error);
    renderAuth();
    await pass(0);

    expect(screen.getByText('loading')).toBeInTheDocument();
    expect(getAuth().user).toBeUndefined();
    expect(getAuth().startupRetry?.retryAt).toBeGreaterThan(Date.now());
  });

  it('a failed profile load is retried too, even a 401', async () => {
    refreshMock.mockResolvedValue(undefined);
    api.me
      .mockRejectedValueOnce(new ApiError(401, undefined, {}, 'boom'))
      .mockResolvedValueOnce(profile);
    renderAuth();
    await pass(0);
    expect(screen.getByText('loading')).toBeInTheDocument();

    await pass(5_000);
    expect(screen.getByText('hello A')).toBeInTheDocument();
    expect(getAuth().startupRetry).toBeNull();
  });

  it('a 401 on a later attempt ends the session', async () => {
    refreshMock
      .mockRejectedValueOnce(new ApiError(503, undefined, {}, 'down'))
      .mockRejectedValueOnce(new ApiError(401, undefined, {}, 'nope'));
    renderAuth();
    await pass(0);
    await pass(5_000);

    expect(screen.getByText('logged-out')).toBeInTheDocument();
    expect(getAuth().startupRetry).toBeNull();
    await pass(120_000);
    expect(refreshMock).toHaveBeenCalledTimes(2);
  });

  it('waits 5, 10, 20, then 30 s between attempts', async () => {
    refreshMock.mockRejectedValue(new ApiError(503, undefined, {}, 'down'));
    renderAuth();
    await pass(0);

    let calls = 1;
    for (const seconds of [5, 10, 20, 30, 30]) {
      await pass(seconds * 1000 - 1);
      expect(refreshMock).toHaveBeenCalledTimes(calls);
      await pass(1);
      calls += 1;
      expect(refreshMock).toHaveBeenCalledTimes(calls);
    }
  });

  it.each([
    ['30 s without Retry-After', {}, 30],
    ['as long as Retry-After says', { 'retry-after': '42' }, 42],
  ])('after a 429 waits %s', async (_name, headers, seconds) => {
    refreshMock.mockRejectedValue(new ApiError(429, undefined, headers));
    renderAuth();
    await pass(seconds * 1000 - 1);
    expect(refreshMock).toHaveBeenCalledTimes(1);
    await pass(1);
    expect(refreshMock).toHaveBeenCalledTimes(2);
  });

  it('retryNow tries at once and drops the planned attempt', async () => {
    refreshMock.mockRejectedValueOnce(new ApiError(429, undefined, {}));
    renderAuth();
    await pass(0);
    let finish!: () => void;
    refreshMock.mockReturnValue(
      new Promise<void>((resolve) => {
        finish = resolve;
      })
    );
    api.me.mockResolvedValue(profile);

    act(() => getAuth().startupRetry?.retryNow());
    expect(getAuth().startupRetry?.retryAt).toBeNull();
    await pass(60_000);
    expect(refreshMock).toHaveBeenCalledTimes(2);

    finish();
    await pass(0);
    expect(screen.getByText('hello A')).toBeInTheDocument();
  });

  it('a sign-in while waiting cancels the attempts', async () => {
    refreshMock.mockRejectedValue(new ApiError(503, undefined, {}, 'down'));
    renderAuth();
    await pass(0);
    api.login.mockResolvedValue(tokens);
    api.me.mockResolvedValue(profile);
    await act(() => getAuth().login({ email: 'a@b.c', password: 'pw' }));

    expect(screen.getByText('hello A')).toBeInTheDocument();
    expect(getAuth().startupRetry).toBeNull();
    await pass(60_000);
    expect(refreshMock).toHaveBeenCalledTimes(1);
  });
});

describe('AuthProvider startup and other session changes', () => {
  async function renderWaiting(): Promise<void> {
    refreshMock.mockRejectedValue(new ApiError(503, undefined, {}, 'down'));
    renderAuth();
    await waitFor(() => {
      expect(getAuth().startupRetry?.retryAt).toBeTruthy();
    });
  }

  it("another tab's token while waiting → signs in without the countdown", async () => {
    await renderWaiting();
    api.me.mockResolvedValue(profile);
    act(() => {
      window.dispatchEvent(new CustomEvent(AUTH_TOKEN_EVENT));
    });
    expect(await screen.findByText('hello A')).toBeInTheDocument();
    expect(getAuth().startupRetry).toBeNull();
  });

  it('a sign-out in another tab while waiting → logged-out', async () => {
    await renderWaiting();
    act(() => {
      window.dispatchEvent(
        new CustomEvent(AUTH_LOGOUT_EVENT, { detail: { reason: 'user' } })
      );
    });
    expect(screen.getByText('logged-out')).toBeInTheDocument();
    expect(getAuth().startupRetry).toBeNull();
    expect(toastMock).not.toHaveBeenCalled();
  });

  it('signing in over another restored account drops its cached data', async () => {
    const { queryClient } = await renderSignedIn();
    const clearSpy = vi.spyOn(queryClient, 'clear');
    api.login.mockResolvedValue(tokens);
    api.me.mockResolvedValue({ ...profile, id: '2', first_name: 'B' });
    await act(() => getAuth().login({ email: 'b@b.c', password: 'pw' }));
    expect(screen.getByText('hello B')).toBeInTheDocument();
    expect(clearSpy).toHaveBeenCalledTimes(1);
  });
});

describe('AuthProvider login', () => {
  it('login stores token then loads me', async () => {
    await renderSignedOut();
    api.login.mockResolvedValue(tokens);
    let tokenSeenByMe: string | null = null;
    api.me.mockImplementation(() => {
      tokenSeenByMe = tokenStorage.getAccessToken();
      return Promise.resolve(profile);
    });

    await act(async () => {
      await getAuth().login({ email: 'a@b.c', password: 'pw' });
    });

    expect(api.login).toHaveBeenCalledWith({ email: 'a@b.c', password: 'pw' });
    expect(tokenSeenByMe).toBe('at');
    expect(tokenStorage.getAccessToken()).toBe('at');
    expect(screen.getByText('hello A')).toBeInTheDocument();
  });
});

describe('AuthProvider logout', () => {
  it('logout calls /auth/logout when a token exists, then lands on /login without toast', async () => {
    const { queryClient } = await renderSignedIn();
    tokenStorage.set(tokens, { broadcast: false });
    api.logout.mockResolvedValue(undefined);
    const clearSpy = vi.spyOn(queryClient, 'clear');

    await act(async () => {
      await getAuth().logout();
    });

    expect(api.logout).toHaveBeenCalledTimes(1);
    expect(api.revoke).not.toHaveBeenCalled();
    expect(screen.getByText('login-page')).toBeInTheDocument();
    expect(tokenStorage.getAccessToken()).toBeNull();
    expect(getAuth().user).toBeNull();
    expect(clearSpy).toHaveBeenCalled();
    expect(toastMock).not.toHaveBeenCalled();
  });

  it('logout falls back to revoke when logout rejects', async () => {
    await renderSignedIn();
    tokenStorage.set(tokens, { broadcast: false });
    api.logout.mockRejectedValue(new ApiError(500, undefined, {}, 'boom'));
    api.revoke.mockResolvedValue(undefined);

    await act(async () => {
      await getAuth().logout();
    });

    expect(api.logout).toHaveBeenCalledTimes(1);
    expect(api.revoke).toHaveBeenCalledTimes(1);
    expect(screen.getByText('login-page')).toBeInTheDocument();
    expect(toastMock).not.toHaveBeenCalled();
  });

  it('logout with no access token calls revoke only', async () => {
    await renderSignedIn();
    api.revoke.mockResolvedValue(undefined);

    await act(async () => {
      await getAuth().logout();
    });

    expect(api.logout).not.toHaveBeenCalled();
    expect(api.revoke).toHaveBeenCalledTimes(1);
    expect(screen.getByText('login-page')).toBeInTheDocument();
  });

  it('logout never throws, even when revoke rejects too', async () => {
    await renderSignedIn();
    tokenStorage.set(tokens, { broadcast: false });
    api.logout.mockRejectedValue(new Error('net'));
    api.revoke.mockRejectedValue(new Error('net'));

    await act(async () => {
      await expect(getAuth().logout()).resolves.toBeUndefined();
    });
    expect(screen.getByText('login-page')).toBeInTheDocument();
  });

  it('two logout clicks do not throw', async () => {
    await renderSignedIn();
    tokenStorage.set(tokens, { broadcast: false });
    api.logout.mockResolvedValue(undefined);
    api.revoke.mockResolvedValue(undefined);

    await act(async () => {
      const { logout } = getAuth();
      await expect(Promise.all([logout(), logout()])).resolves.toEqual([
        undefined,
        undefined,
      ]);
    });
    expect(screen.getByText('login-page')).toBeInTheDocument();
    expect(toastMock).not.toHaveBeenCalled();
  });
});

describe('AuthProvider session events', () => {
  it("auth:logout {reason:'expired'} while signed in → /login + sessionExpired toast + query cache cleared", async () => {
    const { queryClient } = await renderSignedIn();
    const clearSpy = vi.spyOn(queryClient, 'clear');

    act(() => {
      window.dispatchEvent(
        new CustomEvent(AUTH_LOGOUT_EVENT, { detail: { reason: 'expired' } })
      );
    });

    expect(await screen.findByText('login-page')).toBeInTheDocument();
    expect(clearSpy).toHaveBeenCalledTimes(1);
    expect(toastMock).toHaveBeenCalledTimes(1);
    expect(toastMock).toHaveBeenCalledWith(
      expect.objectContaining({
        title: 'Your session ended, please sign in again',
      })
    );
  });

  it("auth:logout {reason:'revoked'} → signedOutElsewhere toast", async () => {
    await renderSignedIn();

    act(() => {
      window.dispatchEvent(
        new CustomEvent(AUTH_LOGOUT_EVENT, { detail: { reason: 'revoked' } })
      );
    });

    expect(await screen.findByText('login-page')).toBeInTheDocument();
    expect(toastMock).toHaveBeenCalledTimes(1);
    expect(toastMock).toHaveBeenCalledWith(
      expect.objectContaining({ title: 'You were signed out' })
    );
  });

  it('auth:logout while already signed out → no navigation, no toast', async () => {
    await renderSignedOut();

    act(() => {
      window.dispatchEvent(
        new CustomEvent(AUTH_LOGOUT_EVENT, { detail: { reason: 'expired' } })
      );
    });

    expect(screen.getByText('logged-out')).toBeInTheDocument();
    expect(screen.queryByText('login-page')).not.toBeInTheDocument();
    expect(toastMock).not.toHaveBeenCalled();
  });

  it('auth:token while signed out → loads me and signs in', async () => {
    await renderSignedOut();
    api.me.mockResolvedValue(profile);

    act(() => {
      window.dispatchEvent(new CustomEvent(AUTH_TOKEN_EVENT));
    });

    expect(await screen.findByText('hello A')).toBeInTheDocument();
    expect(api.me).toHaveBeenCalledTimes(1);
  });

  it('auth:token while signed in as another user → loads me, clears query cache, switches user', async () => {
    const { queryClient } = await renderSignedIn({ path: '/transactions' });
    const clearSpy = vi.spyOn(queryClient, 'clear');
    api.me.mockResolvedValue({ ...profile, id: '2', first_name: 'B' });

    act(() => {
      window.dispatchEvent(new CustomEvent(AUTH_TOKEN_EVENT));
    });

    expect(await screen.findByText('hello B')).toBeInTheDocument();
    expect(api.me).toHaveBeenCalledTimes(2);
    expect(clearSpy).toHaveBeenCalledTimes(1);
    // navigate() runs in a transition, so the path can commit after the user update.
    await waitFor(() => {
      expect(screen.getByTestId('path')).toHaveTextContent('/dashboard');
    });
  });

  it('auth:token while signed in as the same user → no cache clear', async () => {
    const { queryClient } = await renderSignedIn({ path: '/transactions' });
    const clearSpy = vi.spyOn(queryClient, 'clear');

    await act(async () => {
      window.dispatchEvent(new CustomEvent(AUTH_TOKEN_EVENT));
      await Promise.resolve();
    });

    expect(api.me).toHaveBeenCalledTimes(2);
    expect(clearSpy).not.toHaveBeenCalled();
    expect(screen.getByText('hello A')).toBeInTheDocument();
    expect(screen.getByTestId('path')).toHaveTextContent('/transactions');
  });
});
