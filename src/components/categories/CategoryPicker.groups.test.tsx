import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import MockAdapter from 'axios-mock-adapter';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { ReactElement, ReactNode } from 'react';
import { apiClient } from '@/auth/apiClient';
import { HouseholdTestProvider } from '@/test/household';
import { CategoryPicker, type CategoryValue } from './CategoryPicker';

const GROUPS = '/households/hh-1/category-groups';
const EMPTY: CategoryValue = { category: null, sub_category: null };
const groceries = { id: 'g1', name: 'Groceries' };

function Wrapper({ children }: { children: ReactNode }): ReactElement {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  return (
    <QueryClientProvider client={client}>
      <HouseholdTestProvider>{children}</HouseholdTestProvider>
    </QueryClientProvider>
  );
}

function mockLists(mock: MockAdapter, groups: 'ok' | 'fail' = 'ok'): void {
  mock.onGet('/households/hh-1/categories').reply(200, [
    { id: 'c1', name: 'Dairy', created_at: '', updated_at: '' },
    { id: 'c2', name: 'Snacks', created_at: '', updated_at: '' },
  ]);
  mock.onGet('/households/hh-1/sub-categories').reply(200, [
    {
      id: 's1',
      name: 'Cheese',
      category_id: 'c1',
      category_name: 'Dairy',
      created_at: '',
      updated_at: '',
    },
  ]);
  if (groups === 'fail') {
    mock.onGet(GROUPS).reply(500);
    return;
  }
  mock.onGet(GROUPS).reply(200, {
    groups: [
      {
        ...groceries,
        sort_order: 0,
        template_key: null,
        created_at: '',
        updated_at: '',
        categories: [{ id: 'c1', name: 'Dairy' }],
      },
    ],
    ungrouped: [{ id: 'c2', name: 'Snacks' }],
  });
}

function renderPicker(
  value: CategoryValue,
  onChange: (next: CategoryValue) => void = vi.fn(),
  withGroups = true
): void {
  render(
    <CategoryPicker
      value={value}
      onChange={onChange}
      aria-label="Target"
      withGroups={withGroups}
    />,
    { wrapper: Wrapper }
  );
}

async function openPicker(): Promise<void> {
  const trigger = screen.getByRole('combobox', { name: 'Target' });
  await waitFor(() => expect(trigger).not.toBeDisabled());
  await userEvent.click(trigger);
}

const optionNames = (): string[] =>
  screen.getAllByRole('option').map((o) => o.textContent);

describe('CategoryPicker with groups', () => {
  let mock: MockAdapter;

  beforeEach(() => {
    mock = new MockAdapter(apiClient);
  });
  afterEach(() => {
    mock.restore();
  });

  it('lists a group above its categories and the ungrouped last', async () => {
    mockLists(mock);
    renderPicker(EMPTY);
    await openPicker();
    await screen.findByRole('option', { name: 'Groceries' });
    expect(optionNames()).toEqual([
      'No category',
      'Groceries',
      'Dairy',
      'Cheese',
      'Snacks',
    ]);
    expect(screen.getByText('Ungrouped')).toBeInTheDocument();
  });

  it('picking a group gives a group-only value', async () => {
    mockLists(mock);
    const onChange = vi.fn();
    renderPicker(EMPTY, onChange);
    await openPicker();
    await userEvent.click(
      await screen.findByRole('option', { name: 'Groceries' })
    );
    expect(onChange).toHaveBeenCalledWith({
      group: groceries,
      category: null,
      sub_category: null,
    });
  });

  it('picking a category gives no group', async () => {
    mockLists(mock);
    const onChange = vi.fn();
    renderPicker(EMPTY, onChange);
    await openPicker();
    await screen.findByRole('option', { name: 'Groceries' });
    await userEvent.click(screen.getByRole('option', { name: 'Dairy' }));
    expect(onChange).toHaveBeenCalledWith({
      group: null,
      category: { id: 'c1', name: 'Dairy' },
      sub_category: null,
    });
  });

  it('a search matching a group shows all its categories', async () => {
    mockLists(mock);
    renderPicker(EMPTY);
    await openPicker();
    await screen.findByRole('option', { name: 'Groceries' });
    await userEvent.keyboard('groc');
    await waitFor(() =>
      expect(optionNames()).toEqual(['Groceries', 'Dairy', 'Cheese'])
    );
  });

  it('shows a group value as "name · group"', () => {
    mockLists(mock);
    renderPicker({ group: groceries, category: null, sub_category: null });
    expect(screen.getByRole('combobox', { name: 'Target' })).toHaveTextContent(
      'Groceries · group'
    );
  });

  it('lists the categories without groups when groups fail to load', async () => {
    mockLists(mock, 'fail');
    const onChange = vi.fn();
    renderPicker(EMPTY, onChange);
    await openPicker();
    await waitFor(() =>
      expect(mock.history.get.some((r) => r.url === GROUPS)).toBe(true)
    );
    await userEvent.click(
      await screen.findByRole('option', { name: 'Snacks' })
    );
    expect(screen.queryByRole('option', { name: 'Groceries' })).toBeNull();
    expect(onChange).toHaveBeenCalledWith(
      expect.objectContaining({ category: { id: 'c2', name: 'Snacks' } })
    );
  });

  it('does not load groups without withGroups', async () => {
    mockLists(mock);
    renderPicker(EMPTY, vi.fn(), false);
    await openPicker();
    await screen.findByRole('option', { name: 'Dairy' });
    expect(mock.history.get.some((r) => r.url === GROUPS)).toBe(false);
  });

  it('a search matching only a category keeps its group as a heading, not an option', async () => {
    mockLists(mock);
    const onChange = vi.fn();
    renderPicker(EMPTY, onChange);
    await openPicker();
    await screen.findByRole('option', { name: 'Groceries' });
    await userEvent.keyboard('dai');
    await waitFor(() => expect(optionNames()).toEqual(['Dairy', 'Cheese']));
    expect(screen.getByText('Groceries')).toBeInTheDocument();
    await userEvent.keyboard('{Enter}');
    expect(onChange).toHaveBeenCalledWith(
      expect.objectContaining({ category: { id: 'c1', name: 'Dairy' } })
    );
  });
});
