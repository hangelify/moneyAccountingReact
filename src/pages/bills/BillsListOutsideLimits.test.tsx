// The confirmed list sliced to what is outside the limits of a period.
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
import type { BillOutsideLimitsItem } from '@/types/billsSlice';
import '@/i18n';
import { HouseholdTestProvider, makeHouseholdValue } from '@/test/household';
import { ConfirmedBills } from './ConfirmedBills';
import { BillsCards } from './BillsCards';

vi.mock('@/components/ui/use-toast', () => ({ toast: vi.fn() }));

const OUTSIDE = '/households/hh-1/bills/outside-limits';
const CAT = '11111111-2222-4333-8444-555555555555';
const BY_CAT = `/households/hh-1/bills/by-category/${CAT}`;
const SLICE = 'outside_limits=MONTHLY&period=2026-11-01';
const START =
  `/bills/confirmed?${SLICE}` +
  '&date_from=2026-11-01&date_to=2026-11-30&market_names=Lidl&page=3';

function Location(): ReactElement {
  return <output data-testid="location">{useLocation().search}</output>;
}

// Goes to another URL of the app, as a link from elsewhere would.
function Go({ to }: { to: string }): ReactElement {
  const navigate = useNavigate();
  return (
    <button type="button" onClick={() => void navigate(to)}>
      go
    </button>
  );
}

const currentSearch = (): URLSearchParams =>
  new URLSearchParams(screen.getByTestId('location').textContent);

function renderAt(
  url: string,
  page: ReactElement = <ConfirmedBills />,
  goTo = '/'
): void {
  const qc = new QueryClient({
    defaultOptions: { queries: { retry: false, gcTime: 0 } },
  });
  render(
    <QueryClientProvider client={qc}>
      <HouseholdTestProvider value={makeHouseholdValue()}>
        <MemoryRouter initialEntries={[url]}>
          <Location />
          <Go to={goTo} />
          <Routes>
            <Route path="/bills/confirmed" element={page} />
            <Route path="/bills" element={page} />
          </Routes>
        </MemoryRouter>
      </HouseholdTestProvider>
    </QueryClientProvider>
  );
}

const bill = (
  id: string,
  share: number | null,
  description = `bill ${id}`
): BillOutsideLimitsItem => ({
  id,
  bill_date: '2026-11-05',
  total_amount: 55,
  amount_mismatch: false,
  currency: 'EUR',
  description,
  market: { id: 'm1', name: 'Lidl', city: null },
  created_at: '2026-11-05T10:00:00Z',
  status: 'confirmed',
  household_currency: 'EUR',
  household_amount: 55,
  other_amount: share,
});

const outsideLimits = (
  rows: BillOutsideLimitsItem[] = [bill('b1', 12.5), bill('b2', null)],
  unconverted = 0,
  meta = {
    total: rows.length,
    page: 1,
    limit: 20,
    total_pages: rows.length ? 1 : 0,
  }
): [number, unknown] => [
  200,
  {
    data: rows,
    meta,
    period_type: 'MONTHLY',
    start: '2026-11-01',
    end: '2026-12-01',
    other_total: 87.3,
    household_currency: 'EUR',
    unconverted_lines: unconverted,
  },
];

describe('bills list outside limits', () => {
  let mock: MockAdapter;
  beforeEach(() => {
    vi.clearAllMocks();
    mock = new MockAdapter(apiClient);
    mock.onGet(/\/markets$/).reply(200, []);
  });
  afterEach(() => mock.restore());

  it('shows the chip, the total and each bill share', async () => {
    mock.onGet(OUTSIDE).reply(() => outsideLimits());
    renderAt(START);
    expect(
      await screen.findByText('Outside limits: November 2026')
    ).toBeVisible();
    expect(await screen.findByText('Outside limits: €87.30')).toBeVisible();
    expect(screen.getByText('of which outside limits €12.50')).toBeVisible();
    // A bill with no rate has no share line.
    expect(screen.getAllByText(/^of which/)).toHaveLength(1);
    expect(screen.queryByText(/without an exchange rate/)).toBeNull();
    const req = mock.history.get.find((r) => r.url === OUTSIDE);
    expect(req?.params).toMatchObject({
      period_type: 'MONTHLY',
      date: '2026-11-01',
    });
    expect(
      mock.history.get.some((r) => r.url === '/households/hh-1/bills')
    ).toBe(false);
  });

  it('notes a line left out of the total', async () => {
    mock.onGet(OUTSIDE).reply(() => outsideLimits(undefined, 1));
    renderAt(START);
    expect(
      await screen.findByText(
        '1 line without an exchange rate is not in the total'
      )
    ).toBeVisible();
  });

  it('shows the share on cards too', async () => {
    mock.onGet(OUTSIDE).reply(() => outsideLimits());
    renderAt(`/bills?${SLICE}`, <BillsCards />);
    const [first, second] = await screen.findAllByRole('button', {
      name: 'View bill',
    });
    if (!first || !second) throw new Error('expected two cards');
    expect(
      within(first).getByText('of which outside limits €12.50')
    ).toBeVisible();
    expect(within(second).queryByText(/^of which/)).toBeNull();
  });

  it('removing the chip keeps the other filters and goes to page 1', async () => {
    // Page 3 exists, so only removing the chip can reset the page.
    mock.onGet(OUTSIDE).reply(() =>
      outsideLimits(undefined, 0, {
        total: 50,
        page: 3,
        limit: 20,
        total_pages: 3,
      })
    );
    mock.onGet('/households/hh-1/bills').reply(200, {
      data: [],
      meta: { total: 0, page: 1, limit: 20, total_pages: 0 },
    });
    renderAt(START);
    await userEvent.click(
      await screen.findByRole('button', {
        name: 'Remove outside-limits filter',
      })
    );
    const sp = currentSearch();
    expect(sp.get('outside_limits')).toBeNull();
    expect(sp.get('period')).toBeNull();
    expect(sp.get('date_from')).toBe('2026-11-01');
    expect(sp.get('date_to')).toBe('2026-11-30');
    expect(sp.getAll('market_names')).toEqual(['Lidl']);
    expect(sp.get('page')).toBe('1');
    await screen.findByText('No bills match these filters.');
    expect(screen.queryByText(/Outside limits/)).toBeNull();
  });

  it('dates outside the period list nothing, without an error', async () => {
    mock.onGet(OUTSIDE).reply(() => outsideLimits([]));
    renderAt(
      `/bills/confirmed?${SLICE}&date_from=2026-12-01&date_to=2026-12-31`
    );
    expect(
      await screen.findByText('No bills match these filters.')
    ).toBeVisible();
    expect(screen.getByText('Outside limits: November 2026')).toBeVisible();
    expect(screen.queryByText("Couldn't load bills.")).toBeNull();
  });

  it('an empty slice alone counts as a filter', async () => {
    mock.onGet(OUTSIDE).reply(() => outsideLimits([]));
    renderAt(`/bills/confirmed?${SLICE}`);
    expect(
      await screen.findByText('No bills match these filters.')
    ).toBeVisible();
    expect(screen.queryByText(/Once you confirm a bill/)).toBeNull();
  });

  // HAN-153 item 3b: rows of the previous slice never show under a new chip.
  it('going to a category slice hides the previous rows while loading', async () => {
    mock.onGet(OUTSIDE).reply(() => outsideLimits([bill('a', 12.5, 'Bill A')]));
    const pending: { answer?: (r: [number, unknown]) => void } = {};
    mock.onGet(BY_CAT).reply(
      () =>
        new Promise<[number, unknown]>((resolve) => {
          pending.answer = resolve;
        })
    );
    renderAt(START, <ConfirmedBills />, `/bills/confirmed?category_id=${CAT}`);
    expect(await screen.findByText('Bill A')).toBeVisible();

    await userEvent.click(screen.getByRole('button', { name: 'go' }));
    expect(await screen.findByText('Category: …')).toBeVisible();
    expect(screen.queryByText('Bill A')).toBeNull();
    expect(screen.queryByText(/^of which/)).toBeNull();
    expect(screen.getByText('Loading bill…')).toBeVisible();

    pending.answer?.([
      200,
      {
        data: [{ ...bill('c', null, 'Bill C'), category_amount: 9 }],
        meta: { total: 1, page: 1, limit: 20, total_pages: 1 },
        category: { id: CAT, name: 'Food', archived: false },
        category_total: 9,
        household_currency: 'EUR',
        unconverted_lines: 0,
      },
    ]);
    expect(await screen.findByText('Bill C')).toBeVisible();
    expect(screen.queryByText('Loading bill…')).toBeNull();
  });
});
