import '@/i18n';
import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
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
