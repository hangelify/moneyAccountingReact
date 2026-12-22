import { render, screen, within } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { ApiError } from '@/auth/apiError';
import { HouseholdTestProvider } from '@/test/household';
import type {
  CategoryGroup,
  CategoryGroupList,
  CategoryRef,
} from '@/types/categoryGroups';
import { CategoryGroupsPage } from './CategoryGroupsPage';

const group = (
  id: string,
  name: string,
  sort_order: number,
  categories: CategoryRef[]
): CategoryGroup => ({
  id,
  name,
  sort_order,
  template_key: null,
  created_at: '2026-12-10T00:00:00Z',
  updated_at: '2026-12-10T00:00:00Z',
  categories,
});

/** Groceries g1 [Bread, Dairy, Fruits], Home g2 [], Pets g3 [Cat Supplies];
 *  Electronics is in no group. */
export const LIST: CategoryGroupList = {
  groups: [
    group('g1', 'Groceries', 0, [
      { id: 'c1', name: 'Bread' },
      { id: 'c2', name: 'Dairy' },
      { id: 'c3', name: 'Fruits' },
    ]),
    group('g2', 'Home', 1, []),
    group('g3', 'Pets', 2, [{ id: 'c4', name: 'Cat Supplies' }]),
  ],
  ungrouped: [{ id: 'c5', name: 'Electronics' }],
};

export const failure = (status: number, body: unknown = {}): ApiError =>
  new ApiError(status, body, {}, undefined, {
    url: '/households/hh-2/category-groups/g2/categories',
  });

/** The refusal to move a category with a limit into a group with one. */
export const limitConflict = (
  ...limits: { id: string; amount: number }[]
): ApiError =>
  failure(409, {
    message: 'Category has a limit',
    reason: 'move_conflicts_with_group_limit',
    conflicts: limits.map((l) => ({
      ...l,
      currency: 'EUR',
      period_type: 'MONTHLY',
      effective_to: null,
      target: { type: 'category', id: 'c1', name: 'Bread' },
    })),
  });

export async function renderPage(): Promise<QueryClient> {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  render(
    <QueryClientProvider client={client}>
      <MemoryRouter initialEntries={['/households/hh-2/category-groups']}>
        <HouseholdTestProvider>
          <Routes>
            <Route
              path="/households/:id/category-groups"
              element={<CategoryGroupsPage />}
            />
          </Routes>
        </HouseholdTestProvider>
      </MemoryRouter>
    </QueryClientProvider>
  );
  await screen.findByRole('button', { name: 'New group' });
  return client;
}

export const card = (name: string): HTMLElement =>
  screen.getByRole('region', { name });

/** The names of the categories in a card. */
export const rowsOf = (name: string): (string | null)[] =>
  within(card(name))
    .queryAllByRole('listitem')
    .map((li) => li.textContent);
