import '@/i18n';
import { beforeEach, describe, it, expect, vi } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { useCategoryGroupsQuery } from '@/hooks/useCategoryGroups';
import type * as UseCategoryGroupsModule from '@/hooks/useCategoryGroups';
import { HouseholdTestProvider } from '@/test/household';
import type { CategoryGroup, CategoryGroupList } from '@/types/categoryGroups';
import { CategoryGroupsPage } from './CategoryGroupsPage';

vi.mock('@/hooks/useCategoryGroups', async (importOriginal) => {
  const actual = await importOriginal<typeof UseCategoryGroupsModule>();
  return { ...actual, useCategoryGroupsQuery: vi.fn() };
});

const group = (
  id: string,
  name: string,
  categories: string[]
): CategoryGroup => ({
  id,
  name,
  sort_order: 0,
  template_key: null,
  created_at: '2026-12-10T00:00:00Z',
  updated_at: '2026-12-10T00:00:00Z',
  categories: categories.map((c) => ({ id: `${id}-${c}`, name: c })),
});

// Not alphabetical: the page keeps the order of the server.
const LIST: CategoryGroupList = {
  groups: [
    group('g1', 'Groceries', ['Dairy', 'Bread']),
    group('g2', 'Empty one', []),
    group('g3', 'Pets', ['Cat Supplies']),
  ],
  ungrouped: [
    { id: 'u1', name: 'Pets' },
    { id: 'u2', name: 'Electronics' },
  ],
};

function mockQuery(
  data: CategoryGroupList | undefined,
  extra: Record<string, unknown> = {}
): void {
  const result: unknown = { data, isPending: false, isError: false, ...extra };
  vi.mocked(useCategoryGroupsQuery).mockReturnValue(
    result as ReturnType<typeof useCategoryGroupsQuery>
  );
}

function renderPage(path = '/households/hh-2/category-groups'): void {
  render(
    <QueryClientProvider client={new QueryClient()}>
      <MemoryRouter initialEntries={[path]}>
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
}

const card = (name: string): HTMLElement =>
  screen.getByRole('region', { name });
const items = (el: HTMLElement): (string | null)[] =>
  within(el)
    .queryAllByRole('listitem')
    .map((li) => li.textContent);

describe('CategoryGroupsPage', () => {
  beforeEach(() => {
    mockQuery(LIST);
  });

  it('shows groups and categories in the order of the server, ungrouped last', () => {
    renderPage();
    expect(useCategoryGroupsQuery).toHaveBeenCalledWith('hh-2');
    expect(
      screen.getByRole('heading', {
        level: 1,
        name: 'Family Budget · Category groups',
      })
    ).toBeInTheDocument();
    expect(
      screen
        .getAllByRole('heading', { level: 2 })
        .map((heading) => heading.textContent)
    ).toEqual(['Groceries', 'Empty one', 'Pets', 'No group']);
    expect(items(card('Groceries'))).toEqual(['Dairy', 'Bread']);
    expect(items(card('Pets'))).toEqual(['Cat Supplies']);
    expect(items(card('No group'))).toEqual(['Pets', 'Electronics']);
  });

  it('says how many categories a group has', () => {
    renderPage();
    expect(
      within(card('Groceries')).getByText('2 categories')
    ).toBeInTheDocument();
    expect(within(card('Pets')).getByText('1 category')).toBeInTheDocument();
  });

  it('says when a group has no categories', () => {
    renderPage();
    const empty = card('Empty one');
    expect(within(empty).getByText('No categories')).toBeInTheDocument();
    expect(items(empty)).toEqual([]);
  });

  it('hides "No group" when every category has a group', () => {
    mockQuery({ ...LIST, ungrouped: [] });
    renderPage();
    expect(card('Groceries')).toBeInTheDocument();
    expect(
      screen.queryByRole('region', { name: 'No group' })
    ).not.toBeInTheDocument();
    expect(screen.queryByText('No groups yet')).not.toBeInTheDocument();
  });

  it('says there are no groups yet above the ungrouped categories', () => {
    mockQuery({ ...LIST, groups: [] });
    renderPage();
    expect(
      screen
        .getByText('No groups yet')
        .compareDocumentPosition(card('No group')) &
        Node.DOCUMENT_POSITION_FOLLOWING
    ).toBeTruthy();
  });

  it('says when the budget has no categories', () => {
    mockQuery({ groups: [], ungrouped: [] });
    renderPage();
    expect(
      screen.getByText('This budget has no categories')
    ).toBeInTheDocument();
    expect(screen.queryByText('No groups yet')).not.toBeInTheDocument();
  });

  it('keeps the header and offers a retry when loading fails', async () => {
    const refetch = vi.fn();
    mockQuery(undefined, { isError: true, refetch });
    renderPage();
    expect(
      screen.getByRole('heading', { name: 'Family Budget · Category groups' })
    ).toBeInTheDocument();
    expect(
      screen.getByText("Couldn't load category groups")
    ).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Retry' }));
    expect(refetch).toHaveBeenCalled();
  });

  it('shows the loading state while groups load', () => {
    mockQuery(undefined, { isPending: true });
    renderPage();
    expect(screen.getByText('Loading...')).toBeInTheDocument();
  });

  it('says so for an unknown budget', () => {
    renderPage('/households/nope/category-groups');
    expect(screen.getByText('Budget not found')).toBeInTheDocument();
  });

  it('wraps a long name instead of overflowing', () => {
    const long = 'x'.repeat(40);
    mockQuery({ groups: [group('g1', long, ['y'.repeat(60)])], ungrouped: [] });
    renderPage();
    expect(screen.getByRole('heading', { name: long })).toHaveClass(
      'break-words'
    );
    expect(within(card(long)).getByRole('listitem')).toHaveClass('break-words');
  });
});
