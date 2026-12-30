import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import type { ReactElement } from 'react';
import type * as BankImportsConst from '@/const/bankImports';
import { ThemeProvider } from '@/contexts/ThemeContext';
import { HouseholdTestProvider } from '@/test/household';
import { Header } from './Header';

const auth = vi.hoisted(() => ({
  isAuthenticated: true,
  userId: 'u1',
  startupRetry: null as { retryAt: number } | null,
}));
const modal = vi.hoisted(() => ({
  last: null as { open: boolean; initialTab?: string } | null,
}));
const bankImport = vi.hoisted(() => ({
  enabled: true,
  last: null as { open: boolean } | null,
}));

vi.mock('@/const/bankImports', async (importOriginal) => ({
  ...(await importOriginal<typeof BankImportsConst>()),
  get BANK_IMPORT_ENABLED(): boolean {
    return bankImport.enabled;
  },
}));
vi.mock('@/components/bankImports/BankImportDialog', () => ({
  BankImportDialog: (p: { open: boolean }): null => {
    bankImport.last = p;
    return null;
  },
}));

vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({
    isAuthenticated: auth.isAuthenticated,
    user: auth.isAuthenticated
      ? { id: auth.userId, email: 'a@b.co', first_name: 'Ann' }
      : null,
    startupRetry: auth.startupRetry,
    logout: vi.fn(),
  }),
}));

// Header's signed-in extras talk to the API; they are not under test here.
vi.mock('@/components/header/BatchBell', () => ({
  BatchBell: (): ReactElement => <div />,
}));
vi.mock('@/components/bills/NewBillModal', () => ({
  NewBillModal: (p: { open: boolean; initialTab?: string }): null => {
    modal.last = p;
    return null;
  },
}));

function renderHeader(): () => void {
  const tree = (): ReactElement => (
    <ThemeProvider>
      <HouseholdTestProvider>
        <MemoryRouter>
          <Header />
        </MemoryRouter>
      </HouseholdTestProvider>
    </ThemeProvider>
  );
  const { rerender } = render(tree());
  return () => rerender(tree());
}

describe('Header theme switch', () => {
  it('is not shown to signed-in users (they have it in the user menu)', () => {
    auth.isAuthenticated = true;
    renderHeader();
    expect(
      screen.queryByRole('button', { name: 'Change theme' })
    ).not.toBeInTheDocument();
  });

  it('is shown to guests', () => {
    auth.isAuthenticated = false;
    renderHeader();
    expect(
      screen.getByRole('button', { name: 'Change theme' })
    ).toBeInTheDocument();
  });
});

describe('Header sign-in links', () => {
  const links = (): (string | null)[] =>
    screen.getAllByRole('link').map((link) => link.textContent);

  it('are shown to guests, but not while startup is being retried', () => {
    auth.isAuthenticated = false;
    const rerender = renderHeader();
    expect(links()).toEqual(['AccountingApp', 'Login', 'Register']);

    auth.startupRetry = { retryAt: 1 };
    try {
      rerender();
      expect(links()).toEqual(['AccountingApp']);
    } finally {
      auth.startupRetry = null;
    }
  });
});

describe('Header new bill actions', () => {
  it('Quick entry opens the modal on Manual; New Bill on the last tab', async () => {
    auth.isAuthenticated = true;
    renderHeader();
    await userEvent.click(screen.getByRole('button', { name: 'Quick entry' }));
    expect(modal.last).toMatchObject({ open: true, initialTab: 'manual' });
    await userEvent.click(screen.getByRole('button', { name: 'New Bill' }));
    expect(modal.last?.initialTab).toBeUndefined();
  });

  it.each([
    ['the same user', 'New Bill', 'u1'],
    ['another user', 'New Bill', 'u2'],
    ['the same user', 'Quick entry', 'u1'],
    ['another user', 'Quick entry', 'u2'],
  ])(
    'stays closed when %s signs in after a sign-out (%s)',
    async (_name, action, next) => {
      auth.isAuthenticated = true;
      auth.userId = 'u1';
      const rerender = renderHeader();
      await userEvent.click(screen.getByRole('button', { name: action }));
      expect(modal.last?.open).toBe(true);
      auth.isAuthenticated = false;
      rerender();
      modal.last = null;
      auth.isAuthenticated = true;
      auth.userId = next;
      rerender();
      expect(modal.last).toMatchObject({ open: false });
    }
  );
});

describe('Header import from bank', () => {
  const button = (): HTMLElement | null =>
    screen.queryByRole('button', { name: 'Import from bank' });

  beforeEach(() => {
    auth.isAuthenticated = true;
    bankImport.enabled = true;
    bankImport.last = null;
  });

  it('opens the import dialog', async () => {
    renderHeader();
    expect(bankImport.last?.open).toBe(false);
    await userEvent.click(
      screen.getByRole('button', { name: 'Import from bank' })
    );
    expect(bankImport.last?.open).toBe(true);
  });

  it.each([
    ['the same user', 'u1'],
    ['another user', 'u2'],
  ])('stays closed when %s signs in after a sign-out', async (_name, next) => {
    auth.userId = 'u1';
    const rerender = renderHeader();
    await userEvent.click(
      screen.getByRole('button', { name: 'Import from bank' })
    );
    expect(bankImport.last?.open).toBe(true);
    auth.isAuthenticated = false;
    rerender();
    auth.isAuthenticated = true;
    auth.userId = next;
    rerender();
    expect(bankImport.last?.open).toBe(false);
  });

  it('is absent while the import is switched off', async () => {
    bankImport.enabled = false;
    renderHeader();
    expect(button()).toBeNull();
    expect(bankImport.last).toBeNull();
    await userEvent.click(screen.getByRole('button', { name: 'Open menu' }));
    expect(
      await screen.findByRole('button', { name: 'Quick entry' })
    ).toBeInTheDocument();
    expect(button()).toBeNull();
  });

  it('is not offered to guests', () => {
    auth.isAuthenticated = false;
    renderHeader();
    expect(button()).toBeNull();
    expect(bankImport.last).toBeNull();
  });
});
