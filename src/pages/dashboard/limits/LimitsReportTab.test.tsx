import '@/i18n';
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter, useLocation, useNavigationType } from 'react-router-dom';
import MockAdapter from 'axios-mock-adapter';
import type { ReactElement } from 'react';
import { apiClient } from '@/auth/apiClient';
import { toast } from '@/components/ui/use-toast';
import type * as UseToastModule from '@/components/ui/use-toast';
import { HouseholdTestProvider } from '@/test/household';
import {
  makeReport,
  makeReportCategory,
  makeReportGroup,
} from '@/test/limitReport';
import type { CategoryLimit } from '@/types/categoryLimits';
import type { LimitReport } from '@/types/limitReport';
import type { LimitPeriodType } from '@/lib/limitPeriods';
import { LimitsReportTab } from './LimitsReportTab';

vi.mock('@/components/ui/use-toast', async (importOriginal) => {
  const actual = await importOriginal<typeof UseToastModule>();
  return { ...actual, toast: vi.fn() };
});

const REPORT = '/households/hh-1/category-limits/report';
const LIST = '/households/hh-1/category-limits';

const limit = (type: LimitPeriodType): CategoryLimit => ({
  id: 'l1',
  category_id: 'c1',
  category_name: 'Food',
  category_archived: false,
  period_type: type,
  amount: 100,
  currency: 'EUR',
  effective_from: '2026-01-01',
  effective_to: null,
});

function LocationProbe(): ReactElement {
  const { search } = useLocation();
  const navType = useNavigationType();
  return (
    <output data-testid="search" data-nav={navType}>
      {search}
    </output>
  );
}

function renderTab(search = ''): QueryClient {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  render(
    <QueryClientProvider client={qc}>
      <HouseholdTestProvider>
        <MemoryRouter initialEntries={[`/dashboard/limits${search}`]}>
          <LimitsReportTab />
          <LocationProbe />
        </MemoryRouter>
      </HouseholdTestProvider>
    </QueryClientProvider>
  );
  return qc;
}

const search = (): string => screen.getByTestId('search').textContent;
const navType = (): string | null =>
  screen.getByTestId('search').getAttribute('data-nav');

describe('LimitsReportTab', () => {
  let mock: MockAdapter;

  const reportCalls = (): { params?: unknown }[] =>
    mock.history.get.filter((r) => r.url === REPORT);

  beforeEach(() => {
    vi.useFakeTimers({
      now: new Date('2026-11-19T12:00:00Z'),
      toFake: ['Date'],
    });
    mock = new MockAdapter(apiClient);
    mock.onGet(LIST).reply(200, [limit('MONTHLY')]);
  });
  afterEach(() => {
    mock.restore();
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  it('defaults to the first type with limits and writes nothing to the URL', async () => {
    mock.onGet(LIST).reply(200, [limit('QUARTERLY')]);
    mock.onGet(REPORT).reply(200, makeReport({ period_type: 'QUARTERLY' }));
    renderTab();
    await screen.findByRole('progressbar', { name: 'Food' });
    expect(screen.getByRole('tabpanel')).toHaveAccessibleName('Quarter');
    expect(reportCalls()[0]?.params).toEqual({
      period_type: 'QUARTERLY',
      date: '2026-10-01',
    });
    expect(search()).toBe('');
  });

  it('normalises a mid-period date to the period start', async () => {
    mock.onGet(REPORT).reply(200, makeReport());
    renderTab('?date=2026-11-15');
    await waitFor(() => {
      expect(search()).toBe('?date=2026-11-01');
    });
    expect(navType()).toBe('REPLACE');
    await screen.findByRole('progressbar', { name: 'Food' });
    expect(reportCalls().at(-1)?.params).toEqual({
      period_type: 'MONTHLY',
      date: '2026-11-01',
    });
  });

  it('pulls a far-future date back to the current period', async () => {
    mock.onGet(REPORT).reply(200, makeReport());
    renderTab('?type=MONTHLY&date=2099-01-01');
    await waitFor(() => {
      expect(search()).toBe('?type=MONTHLY&date=2026-11-01');
    });
    expect(navType()).toBe('REPLACE');
    await screen.findByRole('progressbar', { name: 'Food' });
    expect(reportCalls().map((r) => r.params)).not.toContainEqual(
      expect.objectContaining({ date: '2099-01-01' })
    );
  });

  it.each([
    [
      'pulls a far-future date back without a type',
      '?date=2099-01-01',
      '?date=2026-11-01',
    ],
    [
      'keeps a date in the next period',
      '?type=MONTHLY&date=2026-12-15',
      '?type=MONTHLY&date=2026-12-01',
    ],
    ['drops an unknown type from the URL', '?type=WEEKLY', ''],
  ])('%s', async (_name, from, to) => {
    mock.onGet(REPORT).reply(200, makeReport());
    renderTab(from);
    await waitFor(() => {
      expect(search()).toBe(to);
    });
  });

  it('writes both params when stepping to the previous period', async () => {
    mock.onGet(REPORT).reply(200, makeReport());
    renderTab();
    await screen.findByRole('progressbar', { name: 'Food' });
    fireEvent.click(screen.getByRole('button', { name: 'Previous period' }));
    await waitFor(() => {
      expect(search()).toBe('?type=MONTHLY&date=2026-10-01');
    });
  });

  it('puts the worst row first', async () => {
    mock.onGet(REPORT).reply(
      200,
      makeReport({
        categories: [
          makeReportCategory({ category_name: 'Food' }),
          makeReportCategory({
            category_id: 'c-rent',
            category_name: 'Rent',
            spent: 120,
            remaining: -20,
            percent: 120,
          }),
        ],
      })
    );
    renderTab();
    await screen.findByRole('progressbar', { name: 'Rent' });
    expect(screen.getAllByRole('progressbar')[0]).toHaveAccessibleName('Rent');
  });

  it('links each category row to its bills for the period', async () => {
    mock.onGet(REPORT).reply(
      200,
      makeReport({
        categories: [
          makeReportCategory({ category_id: 'c-food', category_name: 'Food' }),
          makeReportCategory({
            category_id: 'c-old',
            category_name: 'Old',
            limit_id: 'l-old',
            category_archived: true,
          }),
        ],
        other_spent: 12,
      })
    );
    renderTab();
    const food = await screen.findByRole('link', { name: 'Food' });
    expect(food).toHaveAttribute(
      'href',
      '/bills/confirmed?category_id=c-food&period_type=MONTHLY&period=2026-11-01&date_from=2026-11-01&date_to=2026-11-30'
    );
    expect(screen.getByRole('link', { name: 'Old' })).toHaveAttribute(
      'href',
      '/bills/confirmed?category_id=c-old&period_type=MONTHLY&period=2026-11-01&date_from=2026-11-01&date_to=2026-11-30'
    );
    const billLinks = screen
      .getAllByRole('link')
      .filter((a) => a.getAttribute('href')?.startsWith('/bills'));
    expect(billLinks.map((a) => a.textContent)).toEqual([
      'Food',
      'Old',
      '€12.00',
    ]);
    expect(billLinks[2]).toHaveAttribute(
      'href',
      '/bills/confirmed?outside_limits=MONTHLY&period=2026-11-01&date_from=2026-11-01&date_to=2026-11-30'
    );
  });

  const noRate = makeReportCategory({
    category_id: 'c-trip',
    category_name: 'Trip',
    limit_id: 'l-trip',
    limit: null,
    remaining: null,
    percent: null,
    base_limit: null,
    limit_currency: 'USD',
  });

  it('counts categories missing from the total', async () => {
    mock
      .onGet(REPORT)
      .reply(200, makeReport({ categories: [makeReportCategory(), noRate] }));
    renderTab();
    expect(
      await screen.findByText(
        '1 limit without an exchange rate is not in the total'
      )
    ).toBeInTheDocument();
    expect(
      screen.getByRole('progressbar', { name: 'Total' })
    ).toBeInTheDocument();
  });

  it('hides the total when no limit has an exchange rate', async () => {
    mock.onGet(REPORT).reply(
      200,
      makeReport({
        categories: [noRate],
        total: {
          base_limit: 0,
          carried_in: 0,
          limit: 0,
          spent: 0,
          remaining: 0,
          percent: null,
        },
      })
    );
    renderTab();
    expect(
      await screen.findByText(
        'No total: none of the limits has an exchange rate'
      )
    ).toBeInTheDocument();
    expect(screen.queryByText('Total')).not.toBeInTheDocument();
    expect(screen.queryByRole('progressbar')).not.toBeInTheDocument();
    expect(screen.queryByText(/not in the total/)).not.toBeInTheDocument();
    expect(screen.getByText('Trip')).toBeInTheDocument();
  });

  it('shows spending outside limits', async () => {
    mock.onGet(REPORT).reply(200, makeReport({ other_spent: 30 }));
    renderTab();
    expect(
      await screen.findByText(/Spending in categories without limits:/)
    ).toBeInTheDocument();
    expect(screen.getByRole('link', { name: '€30.00' })).toHaveAttribute(
      'href',
      expect.stringContaining('outside_limits=MONTHLY')
    );
    expect(
      screen.getByText(/Categories with limits for another period/)
    ).toBeInTheDocument();
  });

  it('has no outside-limits link without such spending', async () => {
    mock.onGet(REPORT).reply(200, makeReport({ other_spent: 0 }));
    renderTab();
    await screen.findByRole('link', { name: 'Food' });
    expect(
      screen.queryByText(/Spending in categories without limits/)
    ).not.toBeInTheDocument();
    expect(
      screen
        .getAllByRole('link')
        .some((a) => a.getAttribute('href')?.includes('outside_limits'))
    ).toBe(false);
  });

  it('shows the unconverted note', async () => {
    mock.onGet(REPORT).reply(
      200,
      makeReport({
        unconverted: [{ currency: 'USD', bill_count: 2, amount: 10 }],
      })
    );
    renderTab();
    expect(await screen.findByText(/US\$10\.00|\$10\.00/)).toBeInTheDocument();
  });

  it('invites to set limits when there are none', async () => {
    mock.onGet(LIST).reply(200, []);
    mock.onGet(REPORT).reply(200, makeReport({ categories: [] }));
    renderTab();
    expect(await screen.findByText('No limits yet')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Set limits' })).toHaveAttribute(
      'href',
      '/households/hh-1/limits'
    );
  });

  it('says there are no limits for the period when other types have some', async () => {
    mock.onGet(REPORT).reply(200, makeReport({ categories: [] }));
    renderTab();
    expect(
      await screen.findByText('No monthly limits for November 2026')
    ).toBeInTheDocument();
  });

  it('shows an error with retry', async () => {
    mock.onGet(REPORT).replyOnce(500).onGet(REPORT).reply(200, makeReport());
    renderTab();
    const error = await screen.findByText(
      "Couldn't load limits for this period"
    );
    expect(error.closest('.bg-destructive\\/10')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Retry' }));
    await screen.findByRole('progressbar', { name: 'Food' });
    expect(reportCalls()).toHaveLength(2);
  });

  it('keeps the rows next to the banner when a refetch fails', async () => {
    mock.onGet(REPORT).replyOnce(200, makeReport()).onGet(REPORT).reply(500);
    const qc = renderTab();
    await screen.findByRole('progressbar', { name: 'Food' });
    await qc.invalidateQueries({ queryKey: ['households'] });
    const error = await screen.findByText(
      "Couldn't load limits for this period"
    );
    expect(error.closest('.bg-destructive\\/10')).not.toBeNull();
    expect(
      screen.getByRole('progressbar', { name: 'Food' })
    ).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Retry' })).toBeInTheDocument();
  });

  it('falls back to monthly when the limits list fails', async () => {
    mock.onGet(LIST).reply(500);
    mock.onGet(REPORT).reply(200, makeReport({ categories: [] }));
    renderTab();
    expect(
      await screen.findByText('No monthly limits for November 2026')
    ).toBeInTheDocument();
    expect(reportCalls()[0]?.params).toEqual({
      period_type: 'MONTHLY',
      date: '2026-11-01',
    });
  });

  it('quarter report names the month the carry-over came from', async () => {
    mock.onGet(LIST).reply(200, [limit('QUARTERLY')]);
    mock.onGet(REPORT).reply(
      200,
      makeReport({
        period_type: 'QUARTERLY',
        start: '2026-10-01',
        end: '2027-01-01',
        categories: [
          makeReportCategory({
            carried_in: -10,
            base_limit: 300,
            limit: 290,
            carried_from: {
              period_type: 'MONTHLY',
              period_start: '2026-09-01',
            },
          }),
        ],
      })
    );
    renderTab('?type=QUARTERLY&date=2026-10-01');
    expect(
      await screen.findByText(/carry-over -€10\.00 from September 2026/)
    ).toBeInTheDocument();
  });

  it('same-type carry-over keeps the plain breakdown', async () => {
    mock.onGet(REPORT).reply(
      200,
      makeReport({
        categories: [
          makeReportCategory({
            carried_in: 20,
            base_limit: 100,
            limit: 120,
            carried_from: {
              period_type: 'MONTHLY',
              period_start: '2026-10-01',
            },
          }),
        ],
      })
    );
    renderTab('?type=MONTHLY&date=2026-11-01');
    expect(
      await screen.findByText(
        'Limit €120.00 = base €100.00 + carry-over +€20.00'
      )
    ).toBeInTheDocument();
  });

  describe('carry-over', () => {
    const PUT = '/households/hh-1/category-limits/c-food/carry-over';
    const october = (
      o: Parameters<typeof makeReportCategory>[0] = {}
    ): LimitReport =>
      makeReport({
        start: '2026-10-01',
        end: '2026-11-01',
        categories: [
          makeReportCategory({
            spent: 110,
            remaining: -10,
            percent: 110,
            carries_to: { period_type: 'MONTHLY', period_start: '2026-11-01' },
            ...o,
          }),
        ],
      });
    const november = (
      o: Parameters<typeof makeReportCategory>[0] = {}
    ): LimitReport =>
      makeReport({
        start: '2026-11-01',
        end: '2026-12-01',
        categories: [makeReportCategory(o)],
      });

    beforeEach(() => {
      vi.mocked(toast).mockClear();
    });

    it('marks a past period and refetches the report', async () => {
      mock.onGet(REPORT).reply(200, october());
      mock.onPut(PUT).reply(200, makeReportCategory({ limit: 90 }));
      renderTab('?type=MONTHLY&date=2026-10-01');
      fireEvent.click(
        await screen.findByRole('button', {
          name: "Don't carry over the balance of Food",
        })
      );
      await waitFor(() => {
        expect(reportCalls()).toHaveLength(2);
      });
      expect(JSON.parse(String(mock.history.put[0]?.data))).toEqual({
        period_type: 'MONTHLY',
        period_start: '2026-10-01',
        carry_over: false,
      });
      expect(vi.mocked(toast).mock.calls.map((c) => c[0].title)).toEqual([
        'November 2026 limit: €90.00',
      ]);
    });

    it('no carry-over action in a future period', async () => {
      mock.onGet(REPORT).reply(
        200,
        makeReport({
          start: '2026-12-01',
          end: '2027-01-01',
          categories: [
            makeReportCategory({ spent: 0, remaining: 100, percent: 0 }),
          ],
        })
      );
      renderTab('?type=MONTHLY&date=2026-12-01');
      await screen.findByRole('progressbar', { name: 'Food' });
      expect(
        screen.queryByRole('button', { name: /carry over the balance/i })
      ).not.toBeInTheDocument();
    });

    it('month to quarter: labels the next period by its own type', async () => {
      mock.onGet(REPORT).reply(
        200,
        makeReport({
          start: '2026-09-01',
          end: '2026-10-01',
          categories: [
            makeReportCategory({
              spent: 110,
              remaining: -10,
              percent: 110,
              carries_to: {
                period_type: 'QUARTERLY',
                period_start: '2026-10-01',
              },
            }),
          ],
        })
      );
      mock.onPut(PUT).reply(200, makeReportCategory({ limit: 290 }));
      renderTab('?type=MONTHLY&date=2026-09-01');
      expect(
        await screen.findByText('Balance -€10.00 carries over to Q4 2026')
      ).toBeInTheDocument();
      fireEvent.click(
        screen.getByRole('button', {
          name: "Don't carry over the balance of Food",
        })
      );
      await waitFor(() => {
        expect(vi.mocked(toast).mock.calls.map((c) => c[0].title)).toEqual([
          'Q4 2026 limit: €290.00',
        ]);
      });
    });

    it('no next period: no carry action', async () => {
      mock
        .onGet(REPORT)
        .reply(200, november({ carry_over: false, carries_to: null }));
      renderTab('?type=MONTHLY&date=2026-11-01');
      expect(
        await screen.findByText(
          "Balance won't carry over — this limit has no next period"
        )
      ).toBeInTheDocument();
      expect(
        screen.queryByRole('button', { name: /carry over the balance/i })
      ).not.toBeInTheDocument();
    });

    it('marked row with a next period offers to resume', async () => {
      mock.onGet(REPORT).reply(200, november({ carry_over: false }));
      renderTab('?type=MONTHLY&date=2026-11-01');
      expect(
        await screen.findByText("Balance won't carry over to December 2026")
      ).toBeInTheDocument();
      expect(
        screen.getByRole('button', { name: 'Carry over the balance of Food' })
      ).toBeInTheDocument();
    });

    it('a second click while saving sends one request', async () => {
      mock.onGet(REPORT).reply(200, october());
      let release: ((v: [number, unknown]) => void) | undefined;
      mock.onPut(PUT).reply(
        () =>
          new Promise<[number, unknown]>((r) => {
            release = r;
          })
      );
      renderTab('?type=MONTHLY&date=2026-10-01');
      const button = await screen.findByRole('button', {
        name: "Don't carry over the balance of Food",
      });
      fireEvent.click(button);
      await waitFor(() => {
        expect(button).toBeDisabled();
      });
      fireEvent.click(button);
      expect(mock.history.put).toHaveLength(1);
      release?.([200, makeReportCategory()]);
      await waitFor(() => {
        expect(reportCalls()).toHaveLength(2);
      });
    });

    it('keeps the button disabled until the report has refreshed', async () => {
      let releaseReport: ((v: [number, unknown]) => void) | undefined;
      mock
        .onGet(REPORT)
        .replyOnce(200, october())
        .onGet(REPORT)
        .reply(
          () =>
            new Promise<[number, unknown]>((r) => {
              releaseReport = r;
            })
        );
      mock.onPut(PUT).reply(200, makeReportCategory());
      renderTab('?type=MONTHLY&date=2026-10-01');
      const button = await screen.findByRole('button', {
        name: "Don't carry over the balance of Food",
      });
      fireEvent.click(button);
      await waitFor(() => {
        expect(reportCalls()).toHaveLength(2);
      });
      expect(button).toBeDisabled();
      fireEvent.click(button);
      expect(mock.history.put).toHaveLength(1);
      releaseReport?.([200, october({ carry_over: false })]);
      expect(
        await screen.findByRole('button', {
          name: 'Carry over the balance of Food',
        })
      ).toBeEnabled();
    });

    it('archived category can be marked', async () => {
      mock.onGet(REPORT).reply(200, october({ category_archived: true }));
      renderTab('?type=MONTHLY&date=2026-10-01');
      expect(
        await screen.findByRole('button', {
          name: "Don't carry over the balance of Food",
        })
      ).toBeInTheDocument();
    });

    it('shows the breakdown and inaccurate note', async () => {
      mock.onGet(REPORT).reply(
        200,
        november({
          base_limit: 100,
          carried_in: -10,
          limit: 90,
          remaining: 40,
          percent: 55.56,
          carry_incomplete: true,
        })
      );
      renderTab('?type=MONTHLY&date=2026-11-01');
      expect(
        await screen.findByText(
          'Limit €90.00 = base €100.00 + carry-over -€10.00'
        )
      ).toBeInTheDocument();
      expect(
        screen.getByText(
          'Carry-over may be inaccurate: earlier periods have lines without an exchange rate'
        )
      ).toBeInTheDocument();
    });
  });
  describe('groups', () => {
    const GROUPS = '/households/hh-1/category-groups';
    const MANUAL_NOTE =
      'Lines marked "manually" were moved to this group by hand.';
    const PAST_NOTE =
      'Groups as they are today; past periods are counted by them.';
    const withGroup = (o: Partial<LimitReport> = {}): LimitReport =>
      makeReport({ groups: [makeReportGroup()], ...o });

    beforeEach(() => {
      mock.onGet(GROUPS).reply(200, {
        groups: [
          {
            id: 'g-groc',
            name: 'Groceries',
            sort_order: 0,
            template_key: null,
            created_at: '2026-01-01T00:00:00Z',
            updated_at: '2026-01-01T00:00:00Z',
            categories: [
              { id: 'c-dairy', name: 'Dairy' },
              { id: 'c-bread', name: 'Bread' },
            ],
          },
        ],
        ungrouped: [],
      });
    });

    it('shows a group row among the categories, over first', async () => {
      mock.onGet(REPORT).reply(200, withGroup());
      renderTab();
      const bars = await screen.findAllByRole('progressbar');
      expect(bars.map((b) => b.getAttribute('aria-label'))).toEqual([
        'Groceries',
        'Food',
        'Total',
      ]);
      expect(screen.getByText('112%')).toBeInTheDocument();
      expect(screen.getByText('Spent €448.00 of €400.00')).toBeInTheDocument();
      expect(screen.getByText('Over by €48.00')).toBeInTheDocument();
    });

    it('expands a group to its categories', async () => {
      mock.onGet(REPORT).reply(200, withGroup());
      renderTab();
      const toggle = await screen.findByRole('button', {
        name: 'Show categories of Groceries',
      });
      expect(toggle).toHaveAttribute('aria-expanded', 'false');
      expect(screen.queryByText('Dairy')).not.toBeInTheDocument();
      fireEvent.click(toggle);
      expect(toggle).toHaveAttribute('aria-expanded', 'true');
      expect(toggle).toHaveAccessibleName('Hide categories of Groceries');
      expect(
        document.getElementById(toggle.getAttribute('aria-controls') ?? '')
      ).not.toBeNull();
      expect(screen.getByText('Dairy')).toBeInTheDocument();
      expect(
        await screen.findByText('Cat food · manually')
      ).toBeInTheDocument();
      expect(screen.getByText('No category · manually')).toBeInTheDocument();
      expect(screen.getByText(MANUAL_NOTE)).toBeInTheDocument();
      expect(screen.queryByText(PAST_NOTE)).not.toBeInTheDocument();
      fireEvent.click(toggle);
      expect(screen.queryByText('Dairy')).not.toBeInTheDocument();
    });

    it("links the group and its breakdown lines to the group's bills", async () => {
      mock.onGet(REPORT).reply(200, withGroup());
      renderTab();
      const base =
        '/bills/confirmed?group_id=g-groc&period_type=MONTHLY&period=2026-11-01';
      const dates = '&date_from=2026-11-01&date_to=2026-11-30';
      expect(
        await screen.findByRole('link', { name: 'Groceries' })
      ).toHaveAttribute('href', `${base}${dates}`);
      fireEvent.click(
        screen.getByRole('button', { name: 'Show categories of Groceries' })
      );
      expect(screen.getByRole('link', { name: 'Dairy' })).toHaveAttribute(
        'href',
        `${base}&group_category=c-dairy${dates}`
      );
      expect(
        await screen.findByRole('link', { name: 'No category · manually' })
      ).toHaveAttribute('href', `${base}&group_category=none${dates}`);
    });

    it('notes the group makeup only in a past period', async () => {
      mock
        .onGet(REPORT)
        .reply(200, withGroup({ start: '2026-10-01', end: '2026-11-01' }));
      renderTab('?type=MONTHLY&date=2026-10-01');
      fireEvent.click(
        await screen.findByRole('button', {
          name: 'Show categories of Groceries',
        })
      );
      expect(screen.getByText(PAST_NOTE)).toBeInTheDocument();
    });

    it('carries over a group through the groups endpoint', async () => {
      // Same id as the Food category: only the group may show as pending.
      const group = makeReportGroup({
        target: { type: 'group', id: 'c-food', name: 'Groceries' },
        spent: 300,
        remaining: 100,
        percent: 75,
      });
      mock.onGet(REPORT).reply(200, makeReport({ groups: [group] }));
      const put = '/households/hh-1/category-limits/groups/c-food/carry-over';
      mock.onPut(put).reply(() => new Promise(() => undefined));
      renderTab();
      const name = (n: string): string =>
        `Don't carry over the balance of ${n}`;
      fireEvent.click(
        await screen.findByRole('button', { name: name('Groceries') })
      );
      await waitFor(() => {
        expect(mock.history.put[0]?.url).toBe(put);
      });
      expect(
        screen.getByRole('button', { name: name('Groceries') })
      ).toBeDisabled();
      expect(screen.getByRole('button', { name: name('Food') })).toBeEnabled();
    });

    it('a report of groups only is not empty', async () => {
      mock.onGet(REPORT).reply(200, withGroup({ categories: [] }));
      renderTab();
      expect(
        await screen.findByRole('progressbar', { name: 'Groceries' })
      ).toBeInTheDocument();
      expect(screen.queryByText(/No monthly limits/)).not.toBeInTheDocument();
    });

    it('counts a group without a rate in the total note', async () => {
      mock.onGet(REPORT).reply(
        200,
        makeReport({
          groups: [
            makeReportGroup({
              base_limit: null,
              limit: null,
              remaining: null,
              percent: null,
            }),
          ],
        })
      );
      renderTab();
      expect(
        await screen.findByText(
          '1 limit without an exchange rate is not in the total'
        )
      ).toBeInTheDocument();
      expect(
        screen.getByText('Limit €400.00 — no exchange rate')
      ).toBeInTheDocument();
    });

    it('a group without spending has no expand button', async () => {
      mock.onGet(REPORT).reply(
        200,
        makeReport({
          groups: [
            makeReportGroup({
              categories: [],
              spent: 0,
              remaining: 400,
              percent: 0,
            }),
          ],
        })
      );
      renderTab();
      await screen.findByRole('progressbar', { name: 'Groceries' });
      expect(
        screen.queryByRole('button', { name: /categories of Groceries/ })
      ).not.toBeInTheDocument();
    });
  });
});
