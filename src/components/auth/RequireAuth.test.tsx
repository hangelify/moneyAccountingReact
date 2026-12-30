import { describe, it, expect } from 'vitest';
import { act, render, screen } from '@testing-library/react';
import { MemoryRouter, Routes, Route } from 'react-router-dom';
import { RequireAuth } from './RequireAuth';

// Render a controlled tree where AuthContext is mocked at the provider boundary.
import { vi } from 'vitest';
import type * as AuthContextModule from '@/contexts/AuthContext';
vi.mock('@/contexts/AuthContext', async () => {
  const actual = await vi.importActual<typeof AuthContextModule>(
    '@/contexts/AuthContext'
  );
  return {
    ...actual,
    useAuth: vi.fn(),
  };
});
import { useAuth } from '@/contexts/AuthContext';
import userEvent from '@testing-library/user-event';
import '@/i18n';

const profile = {
  id: '1',
  email: 'a@b.c',
  first_name: 'A',
  currency: 'USD',
  email_verified: true,
  created_at: '2026-01-01',
  updated_at: '2026-01-01',
} as const;

type Auth = ReturnType<typeof useAuth>;

function waiting(retry: Partial<NonNullable<Auth['startupRetry']>>): Auth {
  return {
    user: undefined,
    isAuthenticated: false,
    startupRetry: { retryAt: null, retryNow: vi.fn(), ...retry },
    login: vi.fn(),
    register: vi.fn(),
    logout: vi.fn(),
  };
}

function renderAt(initial: string): void {
  render(
    <MemoryRouter initialEntries={[initial]}>
      <Routes>
        <Route path="/login" element={<div>login-page</div>} />
        <Route
          path="/dashboard"
          element={
            <RequireAuth>
              <div>secret</div>
            </RequireAuth>
          }
        />
      </Routes>
    </MemoryRouter>
  );
}

describe('RequireAuth', () => {
  it('shows loading fallback while user is undefined', () => {
    (useAuth as ReturnType<typeof vi.fn>).mockReturnValue({ user: undefined });
    renderAt('/dashboard');
    expect(screen.getByText('Loading...')).toBeInTheDocument();
    expect(screen.queryByText('secret')).not.toBeInTheDocument();
    expect(screen.queryByText('login-page')).not.toBeInTheDocument();
  });

  it('redirects to /login when user is null', () => {
    (useAuth as ReturnType<typeof vi.fn>).mockReturnValue({ user: null });
    renderAt('/dashboard');
    expect(screen.getByText('login-page')).toBeInTheDocument();
  });

  it('renders children when user is a profile', () => {
    (useAuth as ReturnType<typeof vi.fn>).mockReturnValue({ user: profile });
    renderAt('/dashboard');
    expect(screen.getByText('secret')).toBeInTheDocument();
  });

  it('counts down to the next attempt, still on the same page', () => {
    vi.useFakeTimers();
    try {
      vi.mocked(useAuth).mockReturnValue(
        waiting({ retryAt: Date.now() + 24_000 })
      );
      renderAt('/dashboard');
      expect(screen.getByRole('alert')).toHaveTextContent(
        "Can't reach your account right now"
      );
      expect(screen.getByText('Trying again in 24 s')).toBeInTheDocument();
      expect(screen.queryByText('login-page')).not.toBeInTheDocument();
      expect(screen.queryByText('secret')).not.toBeInTheDocument();

      act(() => {
        vi.advanceTimersByTime(4_000);
      });
      expect(screen.getByText('Trying again in 20 s')).toBeInTheDocument();
    } finally {
      vi.useRealTimers();
    }
  });

  it('the button tries again at once', async () => {
    const retryNow = vi.fn();
    vi.mocked(useAuth).mockReturnValue(
      waiting({ retryAt: Date.now() + 24_000, retryNow })
    );
    renderAt('/dashboard');
    await userEvent.click(screen.getByRole('button', { name: 'Try again' }));
    expect(retryNow).toHaveBeenCalledTimes(1);
  });

  it('while an attempt runs the button is disabled', () => {
    vi.mocked(useAuth).mockReturnValue(waiting({ retryAt: null }));
    renderAt('/dashboard');
    expect(screen.getByText('Trying again…')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Try again' })).toBeDisabled();
  });
});
