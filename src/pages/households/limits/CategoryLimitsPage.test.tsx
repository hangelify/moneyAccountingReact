import '@/i18n';
import { beforeEach, describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { useCategoryGroupsQuery } from '@/hooks/useCategoryGroups';
import {
  useLimitHistoryQuery,
  useLimitsQuery,
} from '@/hooks/useCategoryLimits';
import { HouseholdTestProvider, makeHouseholdValue } from '@/test/household';
import { CategoryLimitsPage } from './CategoryLimitsPage';
import type { CategoryGroup } from '@/types/categoryGroups';
import { makeGroupLimit } from '@/test/groupLimit';
import { makeLimit } from './testLimits';

const saveMutate = vi.fn();

vi.mock('@/hooks/useCategoryGroups', () => ({
  useCategoryGroupsQuery: vi.fn(),
}));
vi.mock('@/hooks/useCategoryLimits', () => ({
  useLimitsQuery: vi.fn(),
  useLimitHistoryQuery: vi.fn(),
  useSaveLimit: () => ({ mutateAsync: saveMutate, isPending: false }),
  useRemoveLimit: () => ({ mutateAsync: vi.fn(), isPending: false }),
  useRefreshCategoryLimits: () => vi.fn(),
}));

const refetchGroups = vi.fn();
const refetchLimits = vi.fn();

function query(data: unknown, extra: Record<string, unknown> = {}): unknown {
  return { data, isPending: false, isError: false, ...extra };
}

function mockHistory(history: unknown): void {
  vi.mocked(useLimitHistoryQuery).mockReturnValue(
    history as ReturnType<typeof useLimitHistoryQuery>
  );
}

function mockQueries(groups: unknown, limits: unknown): void {
  vi.mocked(useCategoryGroupsQuery).mockReturnValue(
    groups as ReturnType<typeof useCategoryGroupsQuery>
  );
  vi.mocked(useLimitsQuery).mockReturnValue(
    limits as ReturnType<typeof useLimitsQuery>
  );
}

const ref = (id: string, name: string): { id: string; name: string } => ({
  id,
  name,
});

function renderPage(
  path = '/households/hh-2/limits',
  overrides: Parameters<typeof makeHouseholdValue>[0] = {}
): void {
  render(
    <MemoryRouter initialEntries={[path]}>
      <HouseholdTestProvider value={makeHouseholdValue(overrides)}>
        <Routes>
          <Route
            path="/households/:id/limits"
            element={<CategoryLimitsPage />}
          />
        </Routes>
      </HouseholdTestProvider>
    </MemoryRouter>
  );
}

describe('CategoryLimitsPage', () => {
  beforeEach(() => {
    refetchGroups.mockReset();
    refetchLimits.mockReset();
    mockQueries(
      query(
        { groups: [], ungrouped: [ref('c3', 'Transport'), ref('c1', 'Food')] },
        { refetch: refetchGroups }
      ),
      query([makeLimit({ currency: 'MDL' })], { refetch: refetchLimits })
    );
    mockHistory(query([]));
  });

  it('shows the budget, its currency and the rows in order', () => {
    renderPage();
    expect(
      screen.getByRole('heading', { name: 'Family Budget · Limits' })
    ).toBeInTheDocument();
    expect(screen.getByText('Budget currency: MDL')).toBeInTheDocument();
    const names = screen.getAllByRole('listitem').map((li) => li.textContent);
    expect(names[0]).toMatch(/^Food/);
    expect(names[1]).toMatch(/^Transport/);
    expect(useCategoryGroupsQuery).toHaveBeenCalledWith('hh-2');
    expect(useLimitsQuery).toHaveBeenCalledWith('hh-2');
  });

  it('links back to the budgets list', () => {
    renderPage();
    expect(screen.getByRole('link', { name: /Budgets/ })).toHaveAttribute(
      'href',
      '/households'
    );
  });

  it('says so for an unknown budget', () => {
    renderPage('/households/nope/limits');
    expect(screen.getByText('Budget not found')).toBeInTheDocument();
  });

  it('waits for the budgets list before deciding it is unknown', () => {
    renderPage('/households/nope/limits', {
      status: 'loading',
      households: [],
    });
    expect(screen.getByText('Loading...')).toBeInTheDocument();
    expect(screen.queryByText('Budget not found')).not.toBeInTheDocument();
  });

  it('offers a retry when loading fails', async () => {
    const refetchHistory = vi.fn();
    mockHistory(query([], { refetch: refetchHistory }));
    mockQueries(
      query(undefined, { isError: true, refetch: refetchGroups }),
      query([], { refetch: refetchLimits })
    );
    renderPage();
    expect(screen.getByText("Couldn't load limits")).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Retry' }));
    expect(refetchGroups).toHaveBeenCalled();
    expect(refetchLimits).toHaveBeenCalled();
    expect(refetchHistory).toHaveBeenCalled();
  });

  it('keeps the rows when a background refetch fails (HAN-270)', () => {
    mockQueries(
      query(
        { groups: [], ungrouped: [ref('c1', 'Food')] },
        { isError: true, refetch: refetchGroups }
      ),
      query([makeLimit()], { isError: true, refetch: refetchLimits })
    );
    renderPage();
    expect(
      screen.getByRole('button', { name: 'Edit limit for Food' })
    ).toBeInTheDocument();
    expect(screen.queryByText("Couldn't load limits")).not.toBeInTheDocument();
  });

  it('shows groups with their categories and a No group heading', () => {
    mockQueries(
      query({
        groups: [
          {
            id: 'g1',
            name: 'Groceries',
            sort_order: 0,
            template_key: null,
            created_at: '',
            updated_at: '',
            categories: [ref('c1', 'Food')],
          },
        ],
        ungrouped: [ref('c3', 'Transport')],
      }),
      query([makeLimit()])
    );
    renderPage();
    expect(
      screen.getByRole('heading', { name: 'No group' })
    ).toBeInTheDocument();
    expect(screen.getByRole('region', { name: 'Groceries' })).toBeVisible();
    const names = screen.getAllByRole('listitem').map((li) => li.textContent);
    expect(names[0]).toMatch(/^Groceries/);
    expect(names[1]).toMatch(/^Food/);
    expect(names[2]).toMatch(/^Transport/);
  });

  it('shows two groups with limits side by side', () => {
    const g = (id: string, name: string): CategoryGroup => ({
      id,
      name,
      sort_order: 0,
      template_key: null,
      created_at: '',
      updated_at: '',
      categories: [],
    });
    mockQueries(
      query({ groups: [g('g1', 'Groceries'), g('g2', 'Home')], ungrouped: [] }),
      query([makeGroupLimit('g1'), makeGroupLimit('g2', 'Home')])
    );
    renderPage();
    expect(screen.getAllByText('€400.00 / month')).toHaveLength(2);
  });

  it('says when the budget has no categories', () => {
    mockQueries(query({ groups: [], ungrouped: [] }), query([]));
    renderPage();
    expect(
      screen.getByText('This budget has no categories')
    ).toBeInTheDocument();
  });

  it('offers a retry when the budgets list fails to load', async () => {
    const refetch = vi.fn().mockResolvedValue(undefined);
    renderPage('/households/hh-2/limits', {
      status: 'error',
      households: [],
      refetch,
    });
    expect(screen.getByText("Couldn't load limits")).toBeInTheDocument();
    expect(screen.queryByText('Budget not found')).not.toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Retry' }));
    expect(refetch).toHaveBeenCalled();
  });

  it('keeps a newly opened row open when an earlier save finishes', async () => {
    let finish: ((v: unknown) => void) | undefined;
    saveMutate.mockReturnValue(
      new Promise((resolve) => {
        finish = resolve;
      })
    );
    renderPage();
    await userEvent.click(
      screen.getByRole('button', { name: 'Edit limit for Food' })
    );
    await userEvent.clear(screen.getByLabelText('Amount'));
    await userEvent.type(screen.getByLabelText('Amount'), '450');
    await userEvent.click(screen.getByRole('button', { name: 'Save' }));
    await userEvent.click(
      screen.getByRole('button', { name: 'Set limit for Transport' })
    );
    finish?.(makeLimit());
    await new Promise((r) => setTimeout(r, 0));
    expect(screen.getByLabelText('Amount')).toBeInTheDocument();
  });

  it('shows history and archived rows once history loads', () => {
    mockHistory(
      query([
        makeLimit({ id: 'l2', effective_from: '2026-11-01' }),
        makeLimit({
          id: 'l1',
          amount: 250,
          effective_from: '2026-10-01',
          effective_to: '2026-11-01',
        }),
        makeLimit({
          id: 'l3',
          category_id: 'c9',
          category_name: 'Gym',
          category_archived: true,
          effective_to: '2026-11-01',
        }),
      ])
    );
    renderPage();
    expect(
      screen.getByRole('button', { name: 'Limit history for Food' })
    ).toBeInTheDocument();
    const gym = screen
      .getAllByRole('listitem')
      .find((li) => li.textContent.startsWith('Gym'));
    expect(gym).toHaveTextContent('Archived');
    expect(
      screen.getByRole('button', { name: 'Limit history for Gym' })
    ).toBeInTheDocument();
  });

  it('works without history when it fails', () => {
    mockHistory(query(undefined, { isPending: false, isError: true }));
    renderPage();
    expect(screen.getAllByRole('listitem')).toHaveLength(2);
    expect(
      screen.queryByRole('button', { name: /Limit history/ })
    ).not.toBeInTheDocument();
    expect(screen.queryByRole('alert')).toBeNull();
  });

  it('does not wait for history', () => {
    mockHistory(query(undefined, { isPending: true }));
    renderPage();
    expect(screen.getAllByRole('listitem')).toHaveLength(2);
  });
});
