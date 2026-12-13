// The confirmed list filtered by a group from the limits report (HAN-208).
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';
import MockAdapter from 'axios-mock-adapter';
import type { ReactElement } from 'react';
import { apiClient } from '@/auth/apiClient';
import type { BillByGroupItem } from '@/types/billsSlice';
import { toast } from '@/components/ui/use-toast';
import '@/i18n';
import { HouseholdTestProvider, makeHouseholdValue } from '@/test/household';
import { ConfirmedBills } from './ConfirmedBills';

vi.mock('@/components/ui/use-toast', () => ({ toast: vi.fn() }));

const GROUP = '99999999-2222-4333-8444-555555555555';
const DAIRY = '11111111-2222-4333-8444-555555555555';
const BY_GROUP = `/households/hh-1/bills/by-category-group/${GROUP}`;
const START =
  `/bills/confirmed?group_id=${GROUP}&period_type=MONTHLY&period=2026-12-01` +
  `&group_category=${DAIRY}` +
  '&date_from=2026-12-01&date_to=2026-12-31&market_names=Lidl&page=3';

function Location(): ReactElement {
  return <output data-testid="location">{useLocation().search}</output>;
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
          <Routes>
            <Route path="/bills/confirmed" element={page} />
            <Route path="/bills" element={page} />
          </Routes>
        </MemoryRouter>
      </HouseholdTestProvider>
    </QueryClientProvider>
  );
}

const bill = (id: string, share: number | null): BillByGroupItem => ({
  id,
  bill_date: '2026-12-05',
  total_amount: 55,
  amount_mismatch: false,
  currency: 'EUR',
  description: `bill ${id}`,
  market: { id: 'm1', name: 'Lidl', city: null },
  created_at: '2026-12-05T10:00:00Z',
  status: 'confirmed',
  household_currency: 'EUR',
  household_amount: 55,
  group_amount: share,
});

const byGroup = (
  meta = { total: 2, page: 1, limit: 20, total_pages: 1 }
): [number, unknown] => [
  200,
  {
    data: [bill('b1', 40), bill('b2', null)],
    meta,
    group: { id: GROUP, name: 'Food' },
    category: { id: DAIRY, name: 'Dairy', archived: false },
    period_type: 'MONTHLY',
    start: '2026-12-01',
    end: '2027-01-01',
    group_total: 40,
    household_currency: 'EUR',
    unconverted_lines: 0,
  },
];

describe('bills list filtered by group', () => {
  let mock: MockAdapter;
  beforeEach(() => {
    vi.clearAllMocks();
    mock = new MockAdapter(apiClient);
    mock.onGet(/\/markets$/).reply(200, []);
  });
  afterEach(() => mock.restore());

  it('shows the chip, the total and each bill share', async () => {
    mock.onGet(BY_GROUP).reply(() => byGroup());
    renderAt(START);
    expect(
      await screen.findByText('Group: Food › Dairy · December 2026')
    ).toBeVisible();
    expect(screen.getByText('In Food › Dairy: €40.00')).toBeVisible();
    expect(screen.getByText('of which Dairy €40.00')).toBeVisible();
    expect(screen.getAllByText(/^of which/)).toHaveLength(1);
    const req = mock.history.get.find((r) => r.url === BY_GROUP);
    expect(req?.params).toMatchObject({
      period_type: 'MONTHLY',
      date: '2026-12-01',
      category_id: DAIRY,
    });
  });

  it('removing the chip drops the slice keys and keeps the other filters', async () => {
    mock
      .onGet(BY_GROUP)
      .reply(() => byGroup({ total: 50, page: 3, limit: 20, total_pages: 3 }));
    mock.onGet('/households/hh-1/bills').reply(200, {
      data: [],
      meta: { total: 0, page: 1, limit: 20, total_pages: 0 },
    });
    renderAt(START);
    await userEvent.click(
      await screen.findByRole('button', { name: 'Remove group filter' })
    );
    const sp = currentSearch();
    for (const key of ['group_id', 'group_category', 'period_type', 'period'])
      expect(sp.get(key)).toBeNull();
    expect(sp.get('date_from')).toBe('2026-12-01');
    expect(sp.get('date_to')).toBe('2026-12-31');
    expect(sp.getAll('market_names')).toEqual(['Lidl']);
    expect(sp.get('page')).toBe('1');
    await screen.findByText('No bills match these filters.');
    expect(screen.queryByText(/Group/)).toBeNull();
  });

  it('a 404 shows "Group unavailable" and an empty list, no toast', async () => {
    mock.onGet(BY_GROUP).reply(404, { message: 'Category group not found' });
    renderAt(START);
    expect(await screen.findByText('Group unavailable')).toBeVisible();
    expect(screen.getByText('No bills match these filters.')).toBeVisible();
    expect(screen.queryByText("Couldn't load bills.")).toBeNull();
    expect(toast).not.toHaveBeenCalled();
  });
});
