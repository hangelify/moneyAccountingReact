import '@/i18n';
import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { HouseholdTestProvider } from '@/test/household';
import type { PossibleDuplicate } from '@/types/bills';
import { DuplicateOfAlert } from './DuplicateOfAlert';

const original: PossibleDuplicate = {
  id: 'b0',
  bill_date: '2026-10-03',
  total_amount: 412.5,
  currency: 'MDL',
  market_name: 'Linella',
  created_by_name: 'Ana',
};

function renderAlert(onUnmark: () => void, busy = false): void {
  render(
    <HouseholdTestProvider>
      <MemoryRouter initialEntries={['/bills/confirmed/b1?page=2']}>
        <Routes>
          <Route
            path="/bills/confirmed/:id"
            element={
              <DuplicateOfAlert
                original={original}
                onUnmark={onUnmark}
                busy={busy}
              />
            }
          />
        </Routes>
      </MemoryRouter>
    </HouseholdTestProvider>
  );
}

describe('DuplicateOfAlert', () => {
  it('links to the original and unmarks', async () => {
    const onUnmark = vi.fn();
    renderAlert(onUnmark);
    expect(screen.getByRole('status')).toHaveClass(
      'bg-muted',
      'sm:items-center'
    );
    const link = screen.getByRole('link', {
      name: "Duplicate of Ana's bill on Oct 3",
    });
    expect(link).toHaveAttribute('href', '/bills/confirmed/b0?page=2&hid=hh-1');
    await userEvent.click(screen.getByRole('button', { name: 'Unmark' }));
    expect(onUnmark).toHaveBeenCalled();
  });

  it('disables Unmark while busy', () => {
    renderAlert(vi.fn(), true);
    expect(screen.getByRole('button', { name: 'Unmark' })).toBeDisabled();
  });
});
