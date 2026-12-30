import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import { BrowserRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { AuthProvider } from '@/contexts/AuthContext';
import { ThemeProvider } from '@/contexts/ThemeContext';
import type * as ApiClientModule from '@/auth/apiClient';
import { ApiError } from '@/auth/apiError';
import type * as BankImportsConst from '@/const/bankImports';
import App from './App';

const flag = vi.hoisted(() => ({ on: true }));

vi.mock('@/const/bankImports', async (importOriginal) => ({
  ...(await importOriginal<typeof BankImportsConst>()),
  get BANK_IMPORT_ENABLED(): boolean {
    return flag.on;
  },
}));

// Signed out, without touching the network.
vi.mock('@/auth/apiClient', async (importOriginal) => ({
  ...(await importOriginal<typeof ApiClientModule>()),
  refreshAccessToken: vi.fn(() => Promise.reject(new ApiError(401, undefined))),
}));

function renderApp(): void {
  render(
    <ThemeProvider>
      <QueryClientProvider client={new QueryClient()}>
        <BrowserRouter>
          <AuthProvider>
            <App />
          </AuthProvider>
        </BrowserRouter>
      </QueryClientProvider>
    </ThemeProvider>
  );
}

beforeEach(() => {
  window.history.pushState({}, '', '/bank-imports/i1');
});
afterEach(() => {
  window.history.pushState({}, '', '/');
});

it('the import page needs a sign-in when the import is on', async () => {
  flag.on = true;
  renderApp();
  await waitFor(() => expect(window.location.pathname).toBe('/login'));
});

it('the import page does not exist when the import is off', async () => {
  flag.on = false;
  renderApp();
  // The session check has ended: the header offers a sign-in.
  await screen.findByRole('link', { name: 'Login' });
  expect(window.location.pathname).toBe('/bank-imports/i1');
  expect(screen.getByRole('main')).toBeEmptyDOMElement();
});
