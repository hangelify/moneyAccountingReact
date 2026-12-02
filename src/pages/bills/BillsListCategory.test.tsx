// The confirmed list filtered by a category from the limits report.
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import {
  MemoryRouter,
  Route,
  Routes,
  useLocation,
  useNavigate,
} from 'react-router-dom';
import MockAdapter from 'axios-mock-adapter';
import type { ReactElement } from 'react';
import { apiClient } from '@/auth/apiClient';
import { toast } from '@/components/ui/use-toast';
import type { BillByCategoryItem } from '@/types/billsSlice';
import '@/i18n';
import { HouseholdTestProvider, makeHouseholdValue } from '@/test/household';
import { ConfirmedBills } from './ConfirmedBills';
import { BillsCards } from './BillsCards';

vi.mock('@/components/ui/use-toast', () => ({ toast: vi.fn() }));

const CAT = '11111111-2222-4333-8444-555555555555';
const BY_CAT = `/households/hh-1/bills/by-category/${CAT}`;
const START =
  `/bills/confirmed?category_id=${CAT}` +
  '&date_from=2026-10-01&date_to=2026-10-31&market_names=Lidl&page=3';

function Location(): ReactElement {
  return <output data-testid="location">{useLocation().search}</output>;
}

function Back(): ReactElement {
  const navigate = useNavigate();
  return (
    <button type="button" onClick={() => void navigate(-1)}>
      back
    </button>
  );
}

const currentSearch = (): URLSearchParams =>
  new URLSearchParams(screen.getByTestId('location').textContent);

function renderAt(url: string, page: ReactElement = <ConfirmedBills />): void {
  const qc = new QueryClient({
    defaultOptions: { queries: { retry: false, gcTime: 0 } },
  });
  render(
    <QueryClientProvider client={qc}>
      <HouseholdTestProvider value={makeHouseholdValue()}>
        <MemoryRouter initialEntries={[url]}>
          <Location />
          <Back />
          <Routes>
            <Route path="/bills/confirmed" element={page} />
            <Route path="/bills" element={page} />
          </Routes>
        </MemoryRouter>
      </HouseholdTestProvider>
    </QueryClientProvider>
  );
}

const bill = (id: string, share: number | null): BillByCategoryItem => ({
  id,
  bill_date: '2026-10-05',
  total_amount: 55,
  amount_mismatch: false,
  currency: 'EUR',
  description: `bill ${id}`,
  market: { id: 'm1', name: 'Lidl', city: null },
  created_at: '2026-10-05T10:00:00Z',
  status: 'confirmed',
  household_currency: 'EUR',
  household_amount: 55,
  category_amount: share,
});

const byCategory = (
  unconverted = 0,
  meta = { total: 2, page: 1, limit: 20, total_pages: 1 }
): [number, unknown] => [
  200,
  {
    data: [bill('b1', 30), bill('b2', null)],
    meta,
    category: { id: CAT, name: 'Food', archived: false },
    category_total: 42.34,
    household_currency: 'EUR',
    unconverted_lines: unconverted,
  },
];

describe('bills list filtered by category', () => {
  let mock: MockAdapter;
  beforeEach(() => {
    vi.clearAllMocks();
    mock = new MockAdapter(apiClient);
    mock.onGet(/\/markets$/).reply(200, []);
  });
  afterEach(() => mock.restore());

  it('shows the chip, the category total and each bill share', async () => {
    mock.onGet(BY_CAT).reply(() => byCategory());
    renderAt(START);
    expect(await screen.findByText('Category: Food')).toBeVisible();
    expect(screen.getByText('In Food: €42.34')).toBeVisible();
    expect(screen.getByText('of which Food €30.00')).toBeVisible();
    // A bill with no rate has no share line.
    expect(screen.getAllByText(/^of which/)).toHaveLength(1);
    expect(screen.queryByText(/without an exchange rate/)).toBeNull();
    expect(
      mock.history.get.some((r) => r.url === '/households/hh-1/bills')
    ).toBe(false);
  });

  it('notes lines left out of the total', async () => {
    mock.onGet(BY_CAT).reply(() => byCategory(2));
    renderAt(START);
    expect(
      await screen.findByText(
        '2 lines without an exchange rate are not in the total'
      )
    ).toBeVisible();
  });

  it('shows the share on cards too', async () => {
    mock.onGet(BY_CAT).reply(() => byCategory());
    renderAt(`/bills?category_id=${CAT}`, <BillsCards />);
    const [first, second] = await screen.findAllByRole('button', {
      name: 'View bill',
    });
    if (!first || !second) throw new Error('expected two cards');
    expect(within(first).getByText('of which Food €30.00')).toBeVisible();
    expect(within(second).queryByText(/^of which/)).toBeNull();
  });

  it('removing the chip keeps the other filters and goes to page 1', async () => {
    // Page 3 exists, so only removing the chip can reset the page.
    mock
      .onGet(BY_CAT)
      .reply(() =>
        byCategory(0, { total: 50, page: 3, limit: 20, total_pages: 3 })
      );
    mock.onGet('/households/hh-1/bills').reply(200, {
      data: [],
      meta: { total: 0, page: 1, limit: 20, total_pages: 0 },
    });
    renderAt(START);
    await userEvent.click(
      await screen.findByRole('button', { name: 'Remove category filter' })
    );
    const sp = currentSearch();
    expect(sp.get('category_id')).toBeNull();
    expect(sp.get('outside_limits')).toBeNull();
    expect(sp.get('date_from')).toBe('2026-10-01');
    expect(sp.get('date_to')).toBe('2026-10-31');
    expect(sp.getAll('market_names')).toEqual(['Lidl']);
    expect(sp.get('page')).toBe('1');
    await screen.findByText('No bills match these filters.');
    expect(
      mock.history.get.some((r) => r.url === '/households/hh-1/bills')
    ).toBe(true);
    expect(screen.queryByText(/Category/)).toBeNull();
  });

  // HAN-153 item 3b: rows of the unsliced list never show under the chip.
  it('back to the category hides the unsliced rows while loading', async () => {
    let calls = 0;
    const pending: { answer?: (r: [number, unknown]) => void } = {};
    mock.onGet(BY_CAT).reply(() => {
      calls += 1;
      if (calls === 1) return byCategory();
      return new Promise<[number, unknown]>((resolve) => {
        pending.answer = resolve;
      });
    });
    mock.onGet('/households/hh-1/bills').reply(200, {
      data: [{ ...bill('p', null), description: 'Plain bill' }],
      meta: { total: 1, page: 1, limit: 20, total_pages: 1 },
    });
    renderAt(START);
    await userEvent.click(
      await screen.findByRole('button', { name: 'Remove category filter' })
    );
    expect(await screen.findByText('Plain bill')).toBeVisible();

    // "Back" lands on the start entry: the snap-to-page-1 effect pushed an
    // entry (setPage uses replace: false), which removing the chip then
    // replaced (setFilters uses replace: true).
    await userEvent.click(screen.getByRole('button', { name: 'back' }));
    expect(await screen.findByText('Category: …')).toBeVisible();
    expect(screen.queryByText('Plain bill')).toBeNull();
    expect(screen.getByText('Loading bill…')).toBeVisible();

    pending.answer?.(byCategory());
    expect(await screen.findByText('In Food: €42.34')).toBeVisible();
    expect(screen.queryByText('Loading bill…')).toBeNull();
  });

  it('a 404 shows "Category unavailable" and an empty list, no toast', async () => {
    mock.onGet(BY_CAT).reply(404, { message: 'Category not found' });
    renderAt(START);
    expect(await screen.findByText('Category unavailable')).toBeVisible();
    expect(screen.getByText('No bills match these filters.')).toBeVisible();
    expect(screen.queryByText("Couldn't load bills.")).toBeNull();
    expect(toast).not.toHaveBeenCalled();
  });

  it('ignores a malformed category_id', async () => {
    mock.onGet('/households/hh-1/bills').reply(200, {
      data: [],
      meta: { total: 0, page: 1, limit: 20, total_pages: 0 },
    });
    renderAt('/bills/confirmed?category_id=abc');
    await screen.findByText(/Once you confirm a bill/);
    expect(screen.queryByText(/Category/)).toBeNull();
    expect(mock.history.get.some((r) => r.url?.includes('by-category'))).toBe(
      false
    );
  });
});
