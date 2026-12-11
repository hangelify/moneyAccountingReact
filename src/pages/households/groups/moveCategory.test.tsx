import '@/i18n';
import { beforeEach, describe, it, expect, vi } from 'vitest';
import { act, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { categoryGroupsApi } from '@/api/categoryGroups';
import { toast } from '@/components/ui/use-toast';
import type * as UseToastModule from '@/components/ui/use-toast';
import { withMovedCategory } from '@/lib/categoryGroupList';
import type { CategoryGroup, CategoryGroupList } from '@/types/categoryGroups';
import { LIST, failure, limitConflict, renderPage, rowsOf } from './testGroups';

vi.mock('@/api/categoryGroups', () => ({
  categoryGroupsApi: {
    list: vi.fn(),
    update: vi.fn(),
    assignCategories: vi.fn(),
    removeCategory: vi.fn(),
  },
}));
vi.mock('@/components/ui/use-toast', async (importOriginal) => {
  const actual = await importOriginal<typeof UseToastModule>();
  return { ...actual, toast: vi.fn() };
});

const api = vi.mocked(categoryGroupsApi);

const toastTitles = (): unknown[] =>
  vi.mocked(toast).mock.calls.map((c) => c[0].title);
const menuButton = (name: string): HTMLElement =>
  screen.getByRole('button', { name: `Actions for ${name}` });
const menuItems = (): (string | null)[] =>
  screen.getAllByRole('menuitem').map((i) => i.textContent);

async function openMenu(name: string): Promise<void> {
  await userEvent.click(menuButton(name));
}
async function move(category: string, item: string): Promise<void> {
  await openMenu(category);
  await userEvent.click(screen.getByRole('menuitem', { name: item }));
}

/** A promise the test settles itself. */
function deferred<T>(): { promise: Promise<T>; resolve: (value: T) => void } {
  let resolve: (value: T) => void = () => undefined;
  const promise = new Promise<T>((r) => {
    resolve = r;
  });
  return { promise, resolve };
}

beforeEach(() => {
  vi.resetAllMocks();
  // One answer, then silence: what moves on screen is not the refetch.
  api.list
    .mockResolvedValueOnce(LIST)
    .mockReturnValue(new Promise(() => undefined));
  api.assignCategories.mockResolvedValue(undefined);
  api.removeCategory.mockResolvedValue(undefined);
});

const answerOnce = (list: CategoryGroupList): void => {
  api.list.mockReset();
  api.list
    .mockResolvedValueOnce(list)
    .mockReturnValue(new Promise(() => undefined));
};

describe('the menu of a category', () => {
  it('offers the other groups and "Remove from group"', async () => {
    await renderPage();
    await openMenu('Bread');
    expect(menuItems()).toEqual(['Home', 'Pets', 'Remove from group']);
    expect(screen.getByText('Move to')).toBeInTheDocument();
  });

  it('offers only groups to a category in none', async () => {
    await renderPage();
    await openMenu('Electronics');
    expect(menuItems()).toEqual(['Groceries', 'Home', 'Pets']);
  });

  it('is not there when there are no groups', async () => {
    answerOnce({ groups: [], ungrouped: LIST.ungrouped });
    await renderPage();
    expect(rowsOf('No group')).toEqual(['Electronics']);
    expect(
      screen.queryByRole('button', { name: 'Actions for Electronics' })
    ).not.toBeInTheDocument();
  });

  it('offers only "Remove from group" in the only group', async () => {
    answerOnce({ groups: LIST.groups.slice(0, 1), ungrouped: [] });
    await renderPage();
    await openMenu('Bread');
    expect(menuItems()).toEqual(['Remove from group']);
    expect(screen.queryByText('Move to')).not.toBeInTheDocument();
  });
});

describe('moving a category', () => {
  it('moves a category once the server has agreed', async () => {
    const answer = deferred<undefined>();
    api.assignCategories.mockReturnValue(answer.promise);
    await renderPage();
    await move('Bread', 'Home');
    expect(api.assignCategories).toHaveBeenCalledWith('hh-2', 'g2', {
      category_ids: ['c1'],
    });
    expect(rowsOf('Groceries')).toEqual(['Bread', 'Dairy', 'Fruits']);
    expect(toast).not.toHaveBeenCalled();
    answer.resolve(undefined);
    await waitFor(() => {
      expect(rowsOf('Home')).toEqual(['Bread']);
    });
    expect(rowsOf('Groceries')).toEqual(['Dairy', 'Fruits']);
    expect(toastTitles()).toEqual(['Bread moved to Home']);
  });

  it('takes a category out of its group', async () => {
    await renderPage();
    await move('Bread', 'Remove from group');
    await waitFor(() => {
      expect(rowsOf('No group')).toEqual(['Bread', 'Electronics']);
    });
    expect(api.removeCategory).toHaveBeenCalledWith('hh-2', 'g1', 'c1');
    expect(toastTitles()).toEqual(['Bread is in no group now']);
  });

  it('shows the move even when the refetch fails', async () => {
    await renderPage();
    api.list.mockRejectedValue(failure(500));
    await move('Bread', 'Home');
    await waitFor(() => {
      expect(api.list).toHaveBeenCalledTimes(2);
    });
    await act(async () => {
      await Promise.resolve();
    });
    expect(rowsOf('Home')).toEqual(['Bread']);
    expect(
      screen.queryByText("Couldn't load category groups")
    ).not.toBeInTheDocument();
  });

  it.each([
    ['the next category', 'Bread', 'Home', 'Actions for Dairy'],
    ['the previous one after the last', 'Fruits', 'Home', 'Actions for Dairy'],
    ['"New group" from an empty card', 'Cat Supplies', 'Home', 'New group'],
  ])('moves focus to %s', async (_what, category, group, focused) => {
    await renderPage();
    await move(category, group);
    await waitFor(() => {
      expect(rowsOf('Home')).toEqual([category]);
    });
    await waitFor(() => {
      expect(screen.getByRole('button', { name: focused })).toHaveFocus();
    });
  });

  it('leaves focus where the user has put it meanwhile', async () => {
    const answer = deferred<undefined>();
    api.assignCategories.mockReturnValue(answer.promise);
    await renderPage();
    await move('Bread', 'Home');
    await waitFor(() => {
      expect(menuButton('Bread')).toHaveFocus();
    });
    act(() => {
      menuButton('Electronics').focus();
    });
    answer.resolve(undefined);
    await waitFor(() => {
      expect(rowsOf('Home')).toEqual(['Bread']);
    });
    expect(menuButton('Electronics')).toHaveFocus();
  });

  it('moves focus even when a refetch shows the move before the answer', async () => {
    const answer = deferred<undefined>();
    api.assignCategories.mockReturnValue(answer.promise);
    const client = await renderPage();
    await move('Bread', 'Home');
    act(() => {
      client.setQueryData(
        ['households', 'hh-2', 'category-groups'],
        withMovedCategory(LIST, { id: 'c1', name: 'Bread' }, 'g2')
      );
    });
    await waitFor(() => {
      expect(rowsOf('Home')).toEqual(['Bread']);
    });
    answer.resolve(undefined);
    await waitFor(() => {
      expect(menuButton('Dairy')).toHaveFocus();
    });
  });

  it('is not undone by a late refetch of the move before', async () => {
    const late = deferred<CategoryGroupList>();
    await renderPage();
    api.list.mockReturnValueOnce(late.promise);
    await move('Bread', 'Home');
    await waitFor(() => {
      expect(rowsOf('Home')).toEqual(['Bread']);
    });
    await move('Dairy', 'Home');
    await waitFor(() => {
      expect(rowsOf('Home')).toEqual(['Bread', 'Dairy']);
    });
    await act(async () => {
      late.resolve(LIST);
      await late.promise;
    });
    expect(rowsOf('Home')).toEqual(['Bread', 'Dairy']);
  });

  it('sends no second move while one is being saved', async () => {
    api.assignCategories.mockReturnValue(new Promise(() => undefined));
    await renderPage();
    await move('Bread', 'Home');
    await openMenu('Electronics');
    for (const item of screen.getAllByRole('menuitem')) {
      expect(item).toHaveAttribute('aria-disabled', 'true');
    }
    await userEvent.keyboard('{Escape}');
    await openMenu('Home');
    for (const name of ['Move up', 'Move down']) {
      expect(screen.getByRole('menuitem', { name })).toHaveAttribute(
        'aria-disabled',
        'true'
      );
    }
  });

  it('moves nothing while the order of groups is being saved', async () => {
    api.update.mockReturnValue(new Promise<CategoryGroup>(() => undefined));
    await renderPage();
    await move('Home', 'Move up');
    await openMenu('Bread');
    for (const item of screen.getAllByRole('menuitem')) {
      expect(item).toHaveAttribute('aria-disabled', 'true');
    }
  });

  it('says so and refreshes when the group or category has changed', async () => {
    api.assignCategories.mockRejectedValue(failure(404));
    await renderPage();
    await move('Bread', 'Home');
    await waitFor(() => {
      expect(toastTitles()).toEqual([
        'The group or category was changed by someone else — the list was refreshed',
      ]);
    });
    expect(api.list).toHaveBeenCalledTimes(2);
  });

  it('says so when the move fails', async () => {
    api.assignCategories.mockRejectedValue(failure(500));
    await renderPage();
    await move('Bread', 'Home');
    await waitFor(() => {
      expect(toastTitles()).toEqual([
        "Couldn't move the category. Please try again.",
      ]);
    });
    expect(rowsOf('Groceries')).toEqual(['Bread', 'Dairy', 'Fruits']);
    await waitFor(() => {
      expect(menuButton('Bread')).toHaveFocus();
    });
  });

  it('shows no message on 403', async () => {
    api.assignCategories.mockRejectedValue(failure(403));
    await renderPage();
    await move('Bread', 'Home');
    await openMenu('Electronics');
    await waitFor(() => {
      expect(
        screen.getByRole('menuitem', { name: 'Home' })
      ).not.toHaveAttribute('aria-disabled');
    });
    expect(toast).not.toHaveBeenCalled();
  });

  it('refreshes categories, limits and the report after a move', async () => {
    const client = await renderPage();
    const keys = [
      ['households', 'hh-2', 'categories'],
      ['households', 'hh-2', 'category-limits'],
      ['households', 'hh-2', 'category-limits', 'history'],
      ['households', 'hh-2', 'dashboard', 'limits-report', 'any'],
    ];
    for (const key of keys) client.setQueryData(key, []);
    await move('Bread', 'Home');
    await waitFor(() => {
      expect(api.list).toHaveBeenCalledTimes(2);
    });
    for (const key of keys) {
      expect(client.getQueryState(key)?.isInvalidated).toBe(true);
    }
  });
});

describe('moving a category with a limit into a group with one', () => {
  // The last one is in force.
  const CONFLICT = limitConflict(
    { id: 'l1', amount: 80 },
    { id: 'l2', amount: 100 }
  );
  const CONFIRM = 'Move and end limit';
  const description = (): string => screen.getByRole('dialog').textContent;

  async function moveIntoConflict(): Promise<void> {
    api.assignCategories.mockRejectedValueOnce(CONFLICT);
    await renderPage();
    await move('Bread', 'Home');
    await screen.findByRole('dialog', { name: 'Move “Bread” to “Home”?' });
  }
  const confirm = (): Promise<void> =>
    userEvent.click(screen.getByRole('button', { name: CONFIRM }));
  const dialogGone = (): Promise<void> =>
    waitFor(() => {
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    });

  it('asks before ending the limit of the category', async () => {
    await moveIntoConflict();
    expect(screen.getByRole('dialog')).toHaveAccessibleDescription(
      "“Home” has its own limit, so the limit of “Bread” (€100.00 / month) will end now. Its history in the current period of the group's limit will be deleted."
    );
    expect(screen.getByText('Bread')).toBeInTheDocument();
    expect(toast).not.toHaveBeenCalled();
  });

  it('moves and ends every named limit when confirmed', async () => {
    await moveIntoConflict();
    await confirm();
    await dialogGone();
    expect(api.assignCategories).toHaveBeenLastCalledWith('hh-2', 'g2', {
      category_ids: ['c1'],
      replace_limit_ids: ['l1', 'l2'],
    });
    await waitFor(() => {
      expect(rowsOf('Home')).toEqual(['Bread']);
    });
    expect(toastTitles()).toEqual(['Bread moved to Home']);
    await waitFor(() => {
      expect(menuButton('Dairy')).toHaveFocus();
    });
  });

  it.each(['Cancel', 'Esc'])('sends nothing more on %s', async (way) => {
    await moveIntoConflict();
    if (way === 'Esc') await userEvent.keyboard('{Escape}');
    else await userEvent.click(screen.getByRole('button', { name: way }));
    await dialogGone();
    expect(api.assignCategories).toHaveBeenCalledTimes(1);
    expect(rowsOf('Groceries')).toEqual(['Bread', 'Dairy', 'Fruits']);
    await waitFor(() => {
      expect(menuButton('Bread')).toHaveFocus();
    });
  });

  it('asks again when the limit has changed meanwhile', async () => {
    await moveIntoConflict();
    api.assignCategories.mockRejectedValueOnce(
      limitConflict({ id: 'l3', amount: 120 })
    );
    await confirm();
    await waitFor(() => {
      expect(description()).toContain('(€120.00 / month)');
    });
    expect(description()).toContain(
      'The limit has just changed. Please check it again.'
    );
    await confirm();
    await dialogGone();
    expect(api.assignCategories).toHaveBeenLastCalledWith('hh-2', 'g2', {
      category_ids: ['c1'],
      replace_limit_ids: ['l3'],
    });
  });

  it.each([
    [
      'the group is gone',
      404,
      'The group or category was changed by someone else — the list was refreshed',
      2,
    ],
    [
      'the server fails',
      500,
      "Couldn't move the category. Please try again.",
      1,
    ],
  ])('closes when %s', async (_what, status, message, lists) => {
    await moveIntoConflict();
    api.assignCategories.mockRejectedValueOnce(failure(status));
    await confirm();
    await dialogGone();
    expect(toastTitles()).toEqual([message]);
    expect(api.list).toHaveBeenCalledTimes(lists);
    expect(rowsOf('Groceries')).toEqual(['Bread', 'Dairy', 'Fruits']);
  });

  it('treats a 409 without limits as a failure', async () => {
    api.assignCategories.mockRejectedValue(failure(409));
    await renderPage();
    await move('Bread', 'Home');
    await waitFor(() => {
      expect(toastTitles()).toEqual([
        "Couldn't move the category. Please try again.",
      ]);
    });
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });
});
