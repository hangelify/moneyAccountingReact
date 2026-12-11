import '@/i18n';
import {
  afterEach,
  beforeEach,
  describe,
  it,
  expect,
  vi,
  type Mock,
} from 'vitest';
import {
  act,
  createEvent,
  fireEvent,
  screen,
  waitFor,
  within,
} from '@testing-library/react';
import { categoryGroupsApi } from '@/api/categoryGroups';
import { withMovedCategory } from '@/lib/categoryGroupList';
import { mockMatchMedia } from '@/test/matchMedia';
import { LIST, card, limitConflict, renderPage, rowsOf } from './testGroups';

vi.mock('@/api/categoryGroups', () => ({
  categoryGroupsApi: {
    list: vi.fn(),
    assignCategories: vi.fn(),
    removeCategory: vi.fn(),
  },
}));

const api = vi.mocked(categoryGroupsApi);
let media: ReturnType<typeof mockMatchMedia>;

beforeEach(() => {
  vi.resetAllMocks();
  media = mockMatchMedia(true);
  api.list
    .mockResolvedValueOnce(LIST)
    .mockReturnValue(new Promise(() => undefined));
  api.assignCategories.mockResolvedValue(undefined);
  api.removeCategory.mockResolvedValue(undefined);
});
afterEach(() => {
  media.restore();
});

/** What the browser carries along; a category by default. */
const transfer = (
  types = ['text/plain', 'application/x-category']
): { setData: Mock; [key: string]: unknown } => ({
  setData: vi.fn(),
  types,
  effectAllowed: 'uninitialized',
  dropEffect: 'none',
});
const row = (group: string, category: string): HTMLElement => {
  const found = within(card(group))
    .getAllByRole('listitem')
    .find((li) => li.textContent === category);
  if (!found) throw new Error(`no ${category} in ${group}`);
  return found;
};
/** A move would have been sent by now. */
const settled = (): Promise<void> =>
  act(async () => {
    await new Promise((r) => setTimeout(r, 0));
  });
const start = (group: string, category: string): void => {
  fireEvent.dragStart(row(group, category), { dataTransfer: transfer() });
};
/** Whether the card takes what is over it: the browser drops only then. */
const accepts = (group: string): boolean =>
  !fireEvent.dragOver(card(group), { dataTransfer: transfer() });
const drop = (group: string): void => {
  fireEvent.drop(card(group), { dataTransfer: transfer() });
};
/** jsdom has no DragEvent, so `relatedTarget` is set by hand. */
const leave = (group: string, to: Element): void => {
  const event = createEvent.dragLeave(card(group));
  Object.defineProperty(event, 'relatedTarget', { value: to });
  fireEvent(card(group), event);
};
const highlighted = (): (string | null)[] =>
  screen
    .getAllByRole('region')
    .filter((c) => c.hasAttribute('data-drag-over'))
    .map((c) => within(c).getByRole('heading').textContent);

describe('dragging a category', () => {
  it('moves a category dropped on another group', async () => {
    await renderPage();
    start('Groceries', 'Bread');
    expect(accepts('Home')).toBe(true);
    drop('Home');
    await waitFor(() => {
      expect(rowsOf('Home')).toEqual(['Bread']);
    });
    expect(api.assignCategories).toHaveBeenCalledWith('hh-2', 'g2', {
      category_ids: ['c1'],
    });
  });

  it('gives the browser data, without which Firefox starts no drag', async () => {
    await renderPage();
    const dataTransfer = transfer();
    fireEvent.dragStart(row('Groceries', 'Bread'), { dataTransfer });
    expect(dataTransfer.setData).toHaveBeenCalledWith('text/plain', 'Bread');
    expect(dataTransfer.setData).toHaveBeenCalledWith(
      'application/x-category',
      'c1'
    );
  });

  it('takes a category dropped on "No group" out of its group', async () => {
    await renderPage();
    start('Groceries', 'Bread');
    expect(accepts('No group')).toBe(true);
    drop('No group');
    await waitFor(() => {
      expect(rowsOf('No group')).toEqual(['Bread', 'Electronics']);
    });
    expect(api.removeCategory).toHaveBeenCalledWith('hh-2', 'g1', 'c1');
  });

  it.each([
    ['Groceries', 'Bread'],
    ['No group', 'Electronics'],
  ])('refuses a drop on its own card: %s', async (group, category) => {
    await renderPage();
    start(group, category);
    expect(accepts(group)).toBe(false);
    drop(group);
    expect(highlighted()).toEqual([]);
    await settled();
    expect(api.assignCategories).not.toHaveBeenCalled();
    expect(api.removeCategory).not.toHaveBeenCalled();
  });

  it('refuses what is not a category', async () => {
    await renderPage();
    expect(accepts('Home')).toBe(false);
    drop('Home');
    await settled();
    expect(api.assignCategories).not.toHaveBeenCalled();
  });

  it('refuses a file after a drag that ended nowhere', async () => {
    await renderPage();
    start('Groceries', 'Bread');
    expect(accepts('Home')).toBe(true);
    fireEvent.dragEnd(row('Groceries', 'Bread'));
    expect(highlighted()).toEqual([]);
    expect(accepts('Home')).toBe(false);
    expect(api.assignCategories).not.toHaveBeenCalled();
  });

  it('refuses a file after the dragged row has gone without a dragend', async () => {
    const client = await renderPage();
    const bread = row('Groceries', 'Bread');
    start('Groceries', 'Bread');
    // Another member has moved it: a refetch puts the row into another card.
    act(() => {
      client.setQueryData(
        ['households', 'hh-2', 'category-groups'],
        withMovedCategory(LIST, { id: 'c1', name: 'Bread' }, 'g2')
      );
    });
    await waitFor(() => {
      expect(rowsOf('Home')).toEqual(['Bread']);
    });
    fireEvent.dragEnd(bread);
    const file = { dataTransfer: transfer(['Files']) };
    expect(fireEvent.dragOver(card('Pets'), file)).toBe(true);
    expect(highlighted()).toEqual([]);
    fireEvent.drop(card('Pets'), file);
    await settled();
    expect(api.assignCategories).not.toHaveBeenCalled();
  });

  it('highlights only the card under the pointer', async () => {
    await renderPage();
    start('Groceries', 'Bread');
    expect(highlighted()).toEqual([]);
    accepts('Home');
    expect(highlighted()).toEqual(['Home']);
    leave('Home', document.body);
    expect(highlighted()).toEqual([]);
    accepts('Pets');
    drop('Pets');
    expect(highlighted()).toEqual([]);
    await waitFor(() => {
      expect(rowsOf('Pets')).toEqual(['Bread', 'Cat Supplies']);
    });
  });

  it('keeps the highlight over the rows of the card', async () => {
    await renderPage();
    start('No group', 'Electronics');
    accepts('Groceries');
    leave('Groceries', row('Groceries', 'Dairy'));
    expect(highlighted()).toEqual(['Groceries']);
  });

  it('asks about the limit after a drop too', async () => {
    api.assignCategories.mockRejectedValue(
      limitConflict({ id: 'l1', amount: 100 })
    );
    await renderPage();
    start('Groceries', 'Bread');
    accepts('Home');
    drop('Home');
    expect(
      await screen.findByRole('dialog', { name: 'Move “Bread” to “Home”?' })
    ).toBeInTheDocument();
  });

  it('cannot start while a move is being saved', async () => {
    api.assignCategories.mockReturnValue(new Promise(() => undefined));
    await renderPage();
    expect(row('Groceries', 'Dairy')).toHaveAttribute('draggable', 'true');
    start('Groceries', 'Bread');
    accepts('Home');
    drop('Home');
    await waitFor(() => {
      expect(row('Groceries', 'Dairy')).toHaveAttribute('draggable', 'false');
    });
  });

  it('is off without a precise pointer', async () => {
    media.setMatches(false);
    await renderPage();
    for (const li of screen.getAllByRole('listitem')) {
      expect(li).not.toHaveAttribute('draggable', 'true');
    }
  });
});
