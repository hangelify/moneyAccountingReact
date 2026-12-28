import '@/i18n';
import { beforeEach, describe, it, expect, vi } from 'vitest';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import {
  QueryClient,
  QueryClientProvider,
  onlineManager,
} from '@tanstack/react-query';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { categoryGroupsApi } from '@/api/categoryGroups';
import { categoryLimitsApi } from '@/api/categoryLimits';
import { ApiError } from '@/auth/apiError';
import { toast } from '@/components/ui/use-toast';
import type * as UseToastModule from '@/components/ui/use-toast';
import { makeGroupLimit } from '@/test/groupLimit';
import { HouseholdTestProvider } from '@/test/household';
import type {
  CategoryGroup,
  CategoryGroupList,
  SavedCategoryGroup,
} from '@/types/categoryGroups';
import { makeLimit } from '../limits/testLimits';
import { CategoryGroupsPage } from './CategoryGroupsPage';

vi.mock('@/api/categoryGroups', () => ({
  categoryGroupsApi: {
    list: vi.fn(),
    create: vi.fn(),
    update: vi.fn(),
    remove: vi.fn(),
  },
}));
vi.mock('@/api/categoryLimits', () => ({
  categoryLimitsApi: { list: vi.fn() },
}));
vi.mock('@/components/ui/use-toast', async (importOriginal) => {
  const actual = await importOriginal<typeof UseToastModule>();
  return { ...actual, toast: vi.fn() };
});

const api = vi.mocked(categoryGroupsApi);
const limitsList = vi.mocked(categoryLimitsApi.list);

const group = (id: string, name: string, sort_order = 0): CategoryGroup => ({
  id,
  name,
  sort_order,
  template_key: null,
  created_at: '2026-12-10T00:00:00Z',
  updated_at: '2026-12-10T00:00:00Z',
  categories: [],
});
const listOf = (...groups: CategoryGroup[]): CategoryGroupList => ({
  groups,
  ungrouped: [{ id: 'c1', name: 'Electronics' }],
});
const GROCERIES = group('g1', 'Groceries', 0);
const HOME = group('g2', 'Home', 1);
const PETS = group('g3', 'Pets', 2);

const savedAs = (id: string, name: string): SavedCategoryGroup => ({
  id,
  name,
  sort_order: 0,
  template_key: null,
  created_at: '2026-12-10T00:00:00Z',
  updated_at: '2026-12-10T00:00:00Z',
});
const failure = (status: number, body: unknown = {}): ApiError =>
  new ApiError(status, body, {}, undefined, {
    url: '/households/hh-2/category-groups',
  });

const toastTitles = (): unknown[] =>
  vi.mocked(toast).mock.calls.map((c) => c[0].title);
/** The names of the cards, "No group" included. */
const cardNames = (): (string | null)[] =>
  screen.getAllByRole('heading', { level: 2 }).map((h) => h.textContent);
const button = (name: string): HTMLElement =>
  screen.getByRole('button', { name });
const menuItem = (name: string): HTMLElement =>
  screen.getByRole('menuitem', { name });
const nameField = (): HTMLElement => screen.getByLabelText('Name');

async function openMenu(name: string): Promise<void> {
  await userEvent.click(button(`Actions for ${name}`));
}

async function openRename(name: string): Promise<void> {
  await openMenu(name);
  await userEvent.click(menuItem('Rename'));
}

async function renderPage(): Promise<QueryClient> {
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

beforeEach(() => {
  vi.resetAllMocks();
  api.list.mockResolvedValue(listOf(GROCERIES, HOME, PETS));
  limitsList.mockResolvedValue([]);
});

describe('creating a category group', () => {
  it('creates a group with a trimmed name and shows it', async () => {
    await renderPage();
    api.create.mockResolvedValue(savedAs('g4', 'Food'));
    api.list.mockResolvedValue(
      listOf(GROCERIES, HOME, PETS, group('g4', 'Food', 3))
    );
    // The page is a column: without it the button takes the whole width.
    expect(button('New group')).toHaveClass('self-start');
    await userEvent.click(button('New group'));
    await userEvent.type(nameField(), '  Food ');
    await userEvent.click(button('Create'));
    await waitFor(() => {
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    });
    expect(api.create).toHaveBeenCalledWith('hh-2', { name: 'Food' });
    expect(cardNames()).toEqual([
      'Groceries',
      'Home',
      'Pets',
      'Food',
      'No group',
    ]);
    await waitFor(() => {
      expect(button('New group')).toHaveFocus();
    });
  });

  it('offers to create a group in a budget without categories', async () => {
    api.list.mockResolvedValue({ groups: [], ungrouped: [] });
    await renderPage();
    expect(
      screen.getByText('This budget has no categories')
    ).toBeInTheDocument();
    expect(button('New group')).toBeEnabled();
  });

  it('says the name is taken and keeps the dialog', async () => {
    await renderPage();
    api.create.mockRejectedValue(failure(409, { message: 'Conflict' }));
    await userEvent.click(button('New group'));
    await userEvent.type(nameField(), 'home');
    await userEvent.click(button('Create'));
    await waitFor(() => {
      expect(nameField()).toHaveAccessibleDescription(
        'A group with this name already exists'
      );
    });
    expect(nameField()).toHaveValue('home');
    expect(nameField()).toHaveFocus();
    expect(toast).not.toHaveBeenCalled();
  });

  it('shows the reason of the server under the field on 400', async () => {
    const reason =
      'name must not contain line breaks, control or invisible characters';
    await renderPage();
    api.create.mockRejectedValue(failure(400, { message: [reason] }));
    await userEvent.click(button('New group'));
    await userEvent.type(nameField(), 'Food');
    await userEvent.click(button('Create'));
    await waitFor(() => {
      expect(nameField()).toHaveAccessibleDescription(reason);
    });
  });

  it('keeps the typed name when saving fails', async () => {
    await renderPage();
    api.create.mockRejectedValue(failure(500));
    await userEvent.click(button('New group'));
    await userEvent.type(nameField(), 'Food');
    await userEvent.click(button('Create'));
    await waitFor(() => {
      expect(toastTitles()).toEqual([
        "Couldn't save the group. Please try again.",
      ]);
    });
    expect(nameField()).toHaveValue('Food');
  });

  it('sends one request on a double click', async () => {
    await renderPage();
    api.create.mockReturnValue(new Promise(() => undefined));
    await userEvent.click(button('New group'));
    await userEvent.type(nameField(), 'Food');
    await userEvent.dblClick(button('Create'));
    expect(api.create).toHaveBeenCalledTimes(1);
  });

  it('shows no message on 403', async () => {
    await renderPage();
    api.create.mockRejectedValue(failure(403));
    await userEvent.click(button('New group'));
    await userEvent.type(nameField(), 'Food');
    await userEvent.click(button('Create'));
    await waitFor(() => {
      expect(button('Create')).toBeEnabled();
    });
    expect(api.create).toHaveBeenCalledTimes(1);
    expect(toast).not.toHaveBeenCalled();
  });

  it('shows the new group even when the refetch fails', async () => {
    await renderPage();
    api.create.mockResolvedValue(savedAs('g4', 'Food'));
    api.list.mockRejectedValue(failure(500));
    await userEvent.click(button('New group'));
    await userEvent.type(nameField(), 'Food');
    await userEvent.click(button('Create'));
    await waitFor(() => {
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    });
    expect(api.list).toHaveBeenCalledTimes(2);
    expect(cardNames()).toEqual([
      'Groceries',
      'Home',
      'Pets',
      'Food',
      'No group',
    ]);
    expect(
      screen.queryByText("Couldn't load category groups")
    ).not.toBeInTheDocument();
  });

  it('shows the new name even when the refetch fails', async () => {
    await renderPage();
    api.update.mockResolvedValue(savedAs('g2', 'House'));
    api.list.mockRejectedValue(failure(500));
    await openRename('Home');
    await userEvent.clear(nameField());
    await userEvent.type(nameField(), 'House');
    await userEvent.click(button('Save'));
    await waitFor(() => {
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    });
    expect(cardNames()).toEqual(['Groceries', 'House', 'Pets', 'No group']);
  });

  it('refreshes categories, limits and the report after a change', async () => {
    const client = await renderPage();
    const keys = [
      ['households', 'hh-2', 'categories'],
      ['households', 'hh-2', 'category-limits'],
      ['households', 'hh-2', 'category-limits', 'history'],
      ['households', 'hh-2', 'dashboard', 'limits-report', 'any'],
    ];
    for (const key of keys) client.setQueryData(key, []);
    const other = ['households', 'hh-1', 'categories'];
    client.setQueryData(other, []);
    api.create.mockResolvedValue(savedAs('g4', 'Food'));
    await userEvent.click(button('New group'));
    await userEvent.type(nameField(), 'Food');
    await userEvent.click(button('Create'));
    await waitFor(() => {
      expect(api.list).toHaveBeenCalledTimes(2);
    });
    for (const key of keys) {
      expect(client.getQueryState(key)?.isInvalidated).toBe(true);
    }
    expect(client.getQueryState(other)?.isInvalidated).toBe(false);
  });
});

describe('renaming a category group', () => {
  it('renames a group', async () => {
    await renderPage();
    api.update.mockResolvedValue(savedAs('g2', 'House'));
    api.list.mockResolvedValue(
      listOf(GROCERIES, group('g2', 'House', 1), PETS)
    );
    await openRename('Home');
    expect(nameField()).toHaveValue('Home');
    expect(button('Save')).toBeDisabled();
    await userEvent.clear(nameField());
    await userEvent.type(nameField(), 'House');
    await userEvent.click(button('Save'));
    await waitFor(() => {
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    });
    expect(api.update).toHaveBeenCalledWith('hh-2', 'g2', { name: 'House' });
    await waitFor(() => {
      expect(button('Actions for House')).toHaveFocus();
    });
  });

  it('closes and refreshes when the renamed group is gone', async () => {
    await renderPage();
    api.update.mockRejectedValue(failure(404));
    api.list.mockResolvedValue(listOf(GROCERIES, PETS));
    await openRename('Home');
    await userEvent.type(nameField(), '!');
    await userEvent.click(button('Save'));
    await waitFor(() => {
      expect(cardNames()).toEqual(['Groceries', 'Pets', 'No group']);
    });
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(toastTitles()).toEqual([
      'The group was already deleted — the list was refreshed',
    ]);
    await waitFor(() => {
      expect(button('New group')).toHaveFocus();
    });
  });

  it.each(['Cancel', 'Esc'])(
    'returns focus to the menu button on %s',
    async (way) => {
      await renderPage();
      await openRename('Home');
      if (way === 'Esc') await userEvent.keyboard('{Escape}');
      else await userEvent.click(button('Cancel'));
      await waitFor(() => {
        expect(button('Actions for Home')).toHaveFocus();
      });
    }
  );

  it('"No group" has no menu', async () => {
    await renderPage();
    expect(
      screen.queryByRole('button', { name: 'Actions for No group' })
    ).not.toBeInTheDocument();
  });
});

describe('ordering category groups', () => {
  const disabled = (name: string): boolean =>
    menuItem(name).getAttribute('aria-disabled') === 'true';

  it('moves a group up at once and saves both positions in turn', async () => {
    await renderPage();
    let finishFirst: () => void = () => undefined;
    api.update.mockReturnValueOnce(
      new Promise((resolve) => {
        finishFirst = () => {
          resolve(savedAs('g2', 'Home'));
        };
      })
    );
    api.update.mockResolvedValue(savedAs('g1', 'Groceries'));
    api.list.mockResolvedValue(
      listOf(group('g2', 'Home', 0), group('g1', 'Groceries', 1), PETS)
    );

    await openMenu('Home');
    await userEvent.click(menuItem('Move up'));
    const moved = ['Home', 'Groceries', 'Pets', 'No group'];
    await waitFor(() => {
      expect(cardNames()).toEqual(moved);
    });
    expect(api.update.mock.calls).toEqual([['hh-2', 'g2', { sort_order: 0 }]]);
    await waitFor(() => {
      expect(button('Actions for Home')).toHaveFocus();
    });

    finishFirst();
    await waitFor(() => {
      expect(api.update.mock.calls).toEqual([
        ['hh-2', 'g2', { sort_order: 0 }],
        ['hh-2', 'g1', { sort_order: 1 }],
      ]);
    });
    await waitFor(() => {
      expect(api.list).toHaveBeenCalledTimes(2);
    });
    expect(cardNames()).toEqual(moved);
    expect(toast).not.toHaveBeenCalled();
  });

  it('the first group cannot go up, the last cannot go down', async () => {
    await renderPage();
    await openMenu('Groceries');
    expect([disabled('Move up'), disabled('Move down')]).toEqual([true, false]);
    await userEvent.keyboard('{Escape}');
    await openMenu('Pets');
    expect([disabled('Move up'), disabled('Move down')]).toEqual([false, true]);
  });

  it('cannot move anything while an order is being saved', async () => {
    await renderPage();
    api.update.mockReturnValue(new Promise(() => undefined));
    await openMenu('Groceries');
    await userEvent.click(menuItem('Move down'));
    await waitFor(() => {
      expect(cardNames()[0]).toBe('Home');
    });
    await openMenu('Groceries');
    expect([disabled('Move up'), disabled('Move down')]).toEqual([true, true]);
    expect(disabled('Rename')).toBe(false);
  });

  it('stops and returns to the order of the server when a save fails', async () => {
    api.list.mockResolvedValue(
      listOf(
        group('g1', 'Groceries', 5),
        group('g2', 'Home', 5),
        group('g3', 'Pets', 5)
      )
    );
    await renderPage();
    api.update.mockResolvedValueOnce(savedAs('g2', 'Home'));
    api.update.mockRejectedValue(failure(500));
    // Saved halfway: the server's order is neither the old nor the new one.
    api.list.mockResolvedValue(
      listOf(
        group('g2', 'Home', 0),
        group('g3', 'Pets', 5),
        group('g1', 'Groceries', 5)
      )
    );
    await openMenu('Home');
    await userEvent.click(menuItem('Move up'));
    await waitFor(() => {
      expect(cardNames()).toEqual(['Home', 'Pets', 'Groceries', 'No group']);
    });
    expect(api.update).toHaveBeenCalledTimes(2);
    expect(toastTitles()).toEqual([
      "Couldn't save the order. Please try again.",
    ]);
  });

  it('drops an unsaved order when the refetch fails too', async () => {
    await renderPage();
    api.update.mockRejectedValue(failure(500));
    api.list.mockRejectedValue(failure(500));
    await openMenu('Home');
    await userEvent.click(menuItem('Move up'));
    await waitFor(() => {
      expect(toast).toHaveBeenCalledTimes(1);
      expect(api.list).toHaveBeenCalledTimes(2);
    });
    expect(cardNames()).toEqual(['Groceries', 'Home', 'Pets', 'No group']);
  });

  it('counts on from what was saved after an order saved halfway', async () => {
    await renderPage();
    api.update.mockResolvedValueOnce(savedAs('g3', 'Pets'));
    api.update.mockRejectedValueOnce(failure(500));
    api.list.mockRejectedValue(failure(500));
    await openMenu('Pets');
    await userEvent.click(menuItem('Move up'));
    await waitFor(() => {
      expect(toast).toHaveBeenCalledTimes(1);
    });
    // Home and Pets are both 1 on the server now: the name decides.
    expect(cardNames()).toEqual(['Groceries', 'Home', 'Pets', 'No group']);

    api.update.mockClear();
    api.update.mockResolvedValue(savedAs('g2', 'Home'));
    await openMenu('Home');
    await userEvent.click(menuItem('Move up'));
    await waitFor(() => {
      expect(api.update.mock.calls).toEqual([
        ['hh-2', 'g2', { sort_order: 0 }],
        ['hh-2', 'g1', { sort_order: 1 }],
        ['hh-2', 'g3', { sort_order: 2 }],
      ]);
    });
  });
});

describe('deleting a category group', () => {
  const NO_LIMIT = 'Its categories will have no group.';
  const dialog = (): HTMLElement => screen.getByRole('dialog');

  async function openDelete(name: string): Promise<void> {
    await openMenu(name);
    await userEvent.click(menuItem('Delete'));
  }
  async function confirmDelete(name: string): Promise<void> {
    await openDelete(name);
    await waitFor(() => {
      expect(button('Delete')).toBeEnabled();
    });
    await userEvent.click(button('Delete'));
  }

  it('deletes a group after a confirmation', async () => {
    await renderPage();
    await openDelete('Home');
    expect(dialog()).toHaveAccessibleName('Delete the group “Home”?');
    await waitFor(() => {
      expect(button('Delete')).toBeEnabled();
    });
    expect(dialog()).toHaveAccessibleDescription(NO_LIMIT);
    expect(api.remove).not.toHaveBeenCalled();

    api.list.mockResolvedValue(listOf(GROCERIES, PETS));
    await userEvent.click(button('Delete'));
    await waitFor(() => {
      expect(cardNames()).toEqual(['Groceries', 'Pets', 'No group']);
    });
    expect(api.remove).toHaveBeenCalledWith('hh-2', 'g2');
    await waitFor(() => {
      expect(button('New group')).toHaveFocus();
    });
  });

  it('warns that the limit of the group will stop applying', async () => {
    limitsList.mockResolvedValue([makeGroupLimit('g2', 'Home'), makeLimit()]);
    await renderPage();
    await openDelete('Home');
    await waitFor(() => {
      expect(dialog()).toHaveAccessibleDescription(
        `${NO_LIMIT} Its limit (€400.00 / month) will stop applying.`
      );
    });
  });

  it('wraps a long name without spaces in the question', async () => {
    const name = 'x'.repeat(40);
    api.list.mockResolvedValue(listOf(group('g9', name, 0)));
    await renderPage();
    await openDelete(name);
    const title = within(dialog()).getByRole('heading');
    expect(title).toHaveClass('break-words');
    expect(title.parentElement).toHaveClass('min-w-0');
  });

  it('takes the group away even when the refetch fails', async () => {
    const bread = { id: 'c1', name: 'Bread' };
    const soap = { id: 'c2', name: 'Soap' };
    api.list.mockResolvedValue({
      groups: [GROCERIES, { ...HOME, categories: [soap] }],
      ungrouped: [bread, { id: 'c3', name: 'Toys' }],
    });
    await renderPage();
    api.list.mockRejectedValue(failure(500));
    await confirmDelete('Home');
    await waitFor(() => {
      expect(cardNames()).toEqual(['Groceries', 'No group']);
    });
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(
      screen.getAllByRole('listitem').map((item) => item.textContent)
    ).toEqual(['Bread', 'Soap', 'Toys']);
    await waitFor(() => {
      expect(button('New group')).toHaveFocus();
    });
  });

  it('says the group may have a limit when offline', async () => {
    const client = await renderPage();
    client.setQueryData(['households', 'hh-2', 'category-limits'], []);
    onlineManager.setOnline(false);
    try {
      await openDelete('Home');
      expect(dialog()).toHaveAccessibleDescription(
        `${NO_LIMIT} If it has a limit, the limit will stop applying.`
      );
    } finally {
      onlineManager.setOnline(true);
    }
  });

  it('does not warn about the limit of another group', async () => {
    limitsList.mockResolvedValue([makeGroupLimit('g1', 'Groceries')]);
    await renderPage();
    await openDelete('Home');
    await waitFor(() => {
      expect(button('Delete')).toBeEnabled();
    });
    expect(dialog()).toHaveAccessibleDescription(NO_LIMIT);
  });

  it('asks for fresh limits even when they are cached', async () => {
    const client = await renderPage();
    client.setDefaultOptions({ queries: { retry: false, staleTime: 300_000 } });
    client.setQueryData(['households', 'hh-2', 'category-limits'], []);
    limitsList.mockResolvedValue([makeGroupLimit('g2', 'Home')]);
    await openDelete('Home');
    await waitFor(() => {
      expect(dialog()).toHaveAccessibleDescription(/Its limit \(€400\.00/);
    });
  });

  it('waits for the limits before letting delete', async () => {
    limitsList.mockReturnValue(new Promise(() => undefined));
    await renderPage();
    await openDelete('Home');
    expect(button('Delete')).toBeDisabled();
  });

  it('still deletes when the limits cannot be loaded', async () => {
    limitsList.mockRejectedValue(failure(500));
    await renderPage();
    await openDelete('Home');
    await waitFor(() => {
      expect(button('Delete')).toBeEnabled();
    });
    expect(dialog()).toHaveAccessibleDescription(
      `${NO_LIMIT} If it has a limit, the limit will stop applying.`
    );
    await userEvent.click(button('Delete'));
    await waitFor(() => {
      expect(api.remove).toHaveBeenCalledWith('hh-2', 'g2');
    });
  });

  it('refreshes when the group is already gone', async () => {
    await renderPage();
    api.remove.mockRejectedValue(failure(404));
    api.list.mockResolvedValue(listOf(GROCERIES, PETS));
    await confirmDelete('Home');
    await waitFor(() => {
      expect(cardNames()).toEqual(['Groceries', 'Pets', 'No group']);
    });
    expect(toastTitles()).toEqual([
      'The group was already deleted — the list was refreshed',
    ]);
    await waitFor(() => {
      expect(button('New group')).toHaveFocus();
    });
  });

  it('says so when deleting fails', async () => {
    await renderPage();
    api.remove.mockRejectedValue(failure(500));
    await confirmDelete('Home');
    await waitFor(() => {
      expect(toastTitles()).toEqual([
        "Couldn't delete the group. Please try again.",
      ]);
    });
    await waitFor(() => {
      expect(button('Actions for Home')).toHaveFocus();
    });
  });

  it('returns focus to the menu button when the delete is cancelled', async () => {
    await renderPage();
    await openDelete('Home');
    await userEvent.click(button('Cancel'));
    await waitFor(() => {
      expect(button('Actions for Home')).toHaveFocus();
    });
    expect(api.remove).not.toHaveBeenCalled();
  });
});
