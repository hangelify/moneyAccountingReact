import '@/i18n';
import { describe, it, expect, vi } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { HouseholdTestProvider } from '@/test/household';
import { MobileNav } from './MobileNav';

describe('MobileNav', () => {
  it('shows the active budget', async () => {
    render(
      <HouseholdTestProvider>
        <MemoryRouter>
          <MobileNav onOpenNewBill={vi.fn()} onOpenQuickEntry={vi.fn()} />
        </MemoryRouter>
      </HouseholdTestProvider>
    );
    await userEvent.click(screen.getByRole('button', { name: 'Open menu' }));
    expect(
      await screen.findByRole('link', { name: 'Budget: Personal' })
    ).toHaveAttribute('href', '/households');
  });
});

describe('MobileNav quick entry', () => {
  it('closes the menu and opens quick entry', async () => {
    const onOpenQuickEntry = vi.fn();
    render(
      <HouseholdTestProvider>
        <MemoryRouter>
          <MobileNav
            onOpenNewBill={vi.fn()}
            onOpenQuickEntry={onOpenQuickEntry}
          />
        </MemoryRouter>
      </HouseholdTestProvider>
    );
    await userEvent.click(screen.getByRole('button', { name: 'Open menu' }));
    await userEvent.click(
      await screen.findByRole('button', { name: 'Quick entry' })
    );
    expect(onOpenQuickEntry).toHaveBeenCalled();
  });
});

describe('MobileNav import from bank', () => {
  const renderNav = async (onOpenBankImport?: () => void): Promise<void> => {
    render(
      <HouseholdTestProvider>
        <MemoryRouter>
          <MobileNav
            onOpenNewBill={vi.fn()}
            onOpenQuickEntry={vi.fn()}
            onOpenBankImport={onOpenBankImport}
          />
        </MemoryRouter>
      </HouseholdTestProvider>
    );
    await userEvent.click(screen.getByRole('button', { name: 'Open menu' }));
    await screen.findByRole('button', { name: 'Quick entry' });
  };

  it('closes the menu and opens the import', async () => {
    const onOpenBankImport = vi.fn();
    await renderNav(onOpenBankImport);
    await userEvent.click(
      screen.getByRole('button', { name: 'Import from bank' })
    );
    expect(onOpenBankImport).toHaveBeenCalledTimes(1);
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
  });

  it('is absent when there is nothing to open', async () => {
    await renderNav();
    expect(
      screen.queryByRole('button', { name: 'Import from bank' })
    ).toBeNull();
  });
});
