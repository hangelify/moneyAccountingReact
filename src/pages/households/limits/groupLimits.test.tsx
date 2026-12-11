import '@/i18n';
import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { categoriesApi } from '@/api/categories';
import { categoryLimitsApi } from '@/api/categoryLimits';
import { HouseholdTestProvider } from '@/test/household';
import { makeGroupLimit } from '@/test/groupLimit';
import { CategoryLimitsPage } from './CategoryLimitsPage';
import { makeCategory, makeLimit } from './testLimits';

vi.mock('@/api/categories', () => ({
  categoriesApi: { list: vi.fn() },
  subCategoriesApi: { list: vi.fn() },
}));
vi.mock('@/api/categoryLimits', () => ({
  categoryLimitsApi: { list: vi.fn(), history: vi.fn() },
}));

describe('CategoryLimitsPage with a limit of a group', () => {
  it('lists only categories when groups have limits', async () => {
    const limits = [
      makeGroupLimit('g1', 'Groceries'),
      makeGroupLimit('g2', 'Home'),
      makeLimit(),
    ];
    vi.mocked(categoriesApi.list).mockResolvedValue([
      makeCategory('c1', 'Food'),
      makeCategory('c2', 'Rent'),
    ]);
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

    expect(await screen.findByText('Food')).toBeInTheDocument();
    expect(screen.getByText('Rent')).toBeInTheDocument();
    expect(screen.getByText('€300.00 / month')).toBeInTheDocument();
    expect(screen.queryByText('Archived')).not.toBeInTheDocument();
    expect(screen.queryByText('€400.00 / month')).not.toBeInTheDocument();
  });
});
