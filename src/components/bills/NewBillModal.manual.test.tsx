import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type MockAdapter from 'axios-mock-adapter';
import '@/i18n';
import {
  HouseholdTestProvider,
  makeHouseholdValue,
  TEST_HOUSEHOLDS,
} from '@/test/household';
import type { HouseholdContextValue } from '@/contexts/HouseholdContext';
import { mockMatchMedia } from '@/test/matchMedia';
import { NewBillModal, __resetNewBillModalState } from './NewBillModal';
import { writeDraft } from './manual/manualDraft';
import { emptyRow } from './manual/manualRow';
import { BATCH_URL, newMock } from './manual/manualTestKit';

vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({ user: { id: 'u1' }, isAuthenticated: true }),
}));

type Tab = 'photo' | 'manual';

function tree(
  open: boolean,
  initialTab: Tab | undefined,
  value: HouseholdContextValue,
  client: QueryClient
): React.JSX.Element {
  return (
    <MemoryRouter>
      <QueryClientProvider client={client}>
        <HouseholdTestProvider value={value}>
          <NewBillModal
            open={open}
            onOpenChange={vi.fn()}
            {...(initialTab ? { initialTab } : {})}
          />
        </HouseholdTestProvider>
      </QueryClientProvider>
    </MemoryRouter>
  );
}

function setup(initialTab?: Tab): {
  rerender: (open: boolean, tab?: Tab, value?: HouseholdContextValue) => void;
} {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  const value = makeHouseholdValue();
  const r = render(tree(true, initialTab, value, client));
  return {
    rerender: (open, tab, v = value) => r.rerender(tree(open, tab, v, client)),
  };
}

const amount = (): HTMLElement | null =>
  document.getElementById('manual-0-amount');

describe('NewBillModal manual tab', () => {
  let mock: MockAdapter;
  let media: ReturnType<typeof mockMatchMedia>;
  beforeEach(() => {
    localStorage.clear();
    __resetNewBillModalState();
    mock = newMock();
    media = mockMatchMedia(true);
  });
  afterEach(() => {
    mock.restore();
    media.restore();
  });

  it('opens on Photo by default', () => {
    setup();
    expect(screen.getByRole('tab', { name: 'Photo' })).toHaveAttribute(
      'aria-selected',
      'true'
    );
    expect(amount()).toBeNull();
  });

  it('opens on Manual with initialTab="manual"', async () => {
    setup('manual');
    expect(screen.getByRole('tab', { name: 'Manual' })).toHaveAttribute(
      'aria-selected',
      'true'
    );
    await waitFor(() => expect(amount()).not.toBeNull());
    expect(
      screen.queryByRole('button', { name: 'Send' })
    ).not.toBeInTheDocument();
  });

  it('remembers the last tab between openings', async () => {
    const { rerender } = setup();
    await userEvent.click(screen.getByRole('tab', { name: 'Manual' }));
    rerender(false);
    rerender(true);
    expect(screen.getByRole('tab', { name: 'Manual' })).toHaveAttribute(
      'aria-selected',
      'true'
    );
  });

  it('switching budget swaps the manual draft', async () => {
    writeDraft('u1', 'hh-1', {
      client_batch_id: 'a',
      rows: [{ ...emptyRow(), amount: 7 }],
    });
    writeDraft('u1', 'hh-2', {
      client_batch_id: 'b',
      rows: [{ ...emptyRow(), amount: 9 }],
    });
    const { rerender } = setup('manual');
    await waitFor(() => expect(amount()).toHaveValue('7'));
    rerender(
      true,
      'manual',
      makeHouseholdValue({ activeHousehold: TEST_HOUSEHOLDS[1] ?? null })
    );
    await waitFor(() => expect(amount()).toHaveValue('9'));
  });

  it('the budget and Photo tab are locked while a manual save is out', async () => {
    writeDraft('u1', 'hh-1', {
      client_batch_id: 'a',
      rows: [
        {
          ...emptyRow(),
          amount: 7,
          category: {
            category: { id: 'c1', name: 'Dairy' },
            sub_category: null,
          },
        },
      ],
    });
    mock.onPost(BATCH_URL).reply(() => new Promise(() => undefined));
    setup('manual');
    await waitFor(() => expect(amount()).toHaveValue('7'));
    const budget = document.getElementById('household');
    expect(budget).not.toBeDisabled();
    await userEvent.click(screen.getByRole('button', { name: 'Save' }));
    await waitFor(() => expect(budget).toBeDisabled());
    expect(screen.getByRole('tab', { name: 'Photo' })).toBeDisabled();
  });
});
