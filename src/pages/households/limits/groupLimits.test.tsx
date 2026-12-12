import '@/i18n';
import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { categoryGroupsApi } from '@/api/categoryGroups';
import { categoryLimitsApi } from '@/api/categoryLimits';
import type { CategoryGroup } from '@/types/categoryGroups';
import { HouseholdTestProvider } from '@/test/household';
import { makeGroupLimit } from '@/test/groupLimit';
import { CategoryLimitsPage } from './CategoryLimitsPage';
import { makeLimit } from './testLimits';

vi.mock('@/api/categoryGroups', () => ({
  categoryGroupsApi: { list: vi.fn() },
}));
vi.mock('@/api/categoryLimits', () => ({
  categoryLimitsApi: { list: vi.fn(), history: vi.fn() },
}));

const group = (
  id: string,
  name: string,
  categories: [string, string][]
): CategoryGroup => ({
  id,
  name,
  sort_order: 0,
  template_key: null,
  created_at: '2026-01-01T00:00:00Z',
  updated_at: '2026-01-01T00:00:00Z',
  categories: categories.map(([cid, cname]) => ({ id: cid, name: cname })),
});

describe('CategoryLimitsPage with limits of groups', () => {
  it('lists the limits of groups', async () => {
    const limits = [
      makeGroupLimit('g1', 'Groceries'),
      makeGroupLimit('g2', 'Home'),
      makeLimit(),
    ];
    vi.mocked(categoryGroupsApi.list).mockResolvedValue({
      groups: [
        group('g1', 'Groceries', [['c1', 'Food']]),
        group('g2', 'Home', [['c2', 'Rent']]),
      ],
      ungrouped: [],
    });
    vi.mocked(categoryLimitsApi.list).mockResolvedValue(limits);
    vi.mocked(categoryLimitsApi.history).mockResolvedValue(limits);
    render(
      <QueryClientProvider
        client={
          new QueryClient({ defaultOptions: { queries: { retry: false } } })
        }
      >
        <MemoryRouter initialEntries={['/households/hh-2/limits']}>
          <HouseholdTestProvider>
            <Routes>
              <Route
                path="/households/:id/limits"
                element={<CategoryLimitsPage />}
              />
            </Routes>
          </HouseholdTestProvider>
        </MemoryRouter>
      </QueryClientProvider>
    );

    expect(await screen.findByText('Groceries')).toBeInTheDocument();
    expect(screen.getByText('Home')).toBeInTheDocument();
    expect(screen.getByText('Food')).toBeInTheDocument();
    expect(screen.getByText('Rent')).toBeInTheDocument();
    expect(screen.getAllByText('€400.00 / month')).toHaveLength(2);
    expect(screen.getAllByText('€300.00 / month')).toHaveLength(1);
    expect(screen.queryByText('Archived')).not.toBeInTheDocument();
  });
});
