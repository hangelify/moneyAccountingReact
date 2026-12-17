import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import {
  act,
  fireEvent,
  screen,
  waitFor,
  within,
} from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type MockAdapter from 'axios-mock-adapter';
import { mockMatchMedia } from '@/test/matchMedia';
import { writeDraft } from './manualDraft';
import { emptyRow, type ManualPart, type ManualRow } from './manualRow';
import {
  BATCH_URL,
  field,
  makeProps,
  newMock,
  partField,
  ready,
  renderForm,
  sentBody,
} from './manualTestKit';

const groceries = {
  group: { id: 'g1', name: 'Groceries' },
  category: null,
  sub_category: null,
};
const pets = {
  group: { id: 'g2', name: 'Pets' },
  category: null,
  sub_category: null,
};
const dairy = {
  category: { id: 'c1', name: 'Dairy' },
  sub_category: null,
};
const part = (
  amount: number | null,
  category: ManualPart['category'] = groceries
): ManualPart => ({ category, amount, note: '' });
const splitRow = (amount: number | null, parts: ManualPart[]): ManualRow => ({
  ...emptyRow(),
  amount,
  category: { category: null, sub_category: null },
  parts,
});
const seed = (rows: ManualRow[]): void =>
  writeDraft('u1', 'hh-1', { client_batch_id: 'k1', rows });

const save = async (): Promise<void> => {
  await userEvent.keyboard('{Control>}{Enter}{/Control}');
};
const saveButton = (): HTMLElement =>
  screen.getByRole('button', { name: 'Save' });

/** Picks an option in the focused picker by typing its name. */
async function pick(name: string): Promise<void> {
  await userEvent.keyboard(name);
  await screen.findByRole('option', { name });
  await userEvent.keyboard('{Enter}');
}

// A whole keyboard flow; under a full parallel run it can pass 5 s.
const LONG_FLOW = { timeout: 15_000 };

describe('ManualExpensesForm split by groups', () => {
  let mock: MockAdapter;
  let media: ReturnType<typeof mockMatchMedia>;

  beforeEach(() => {
    localStorage.clear();
    mock = newMock();
    mock.onPost(BATCH_URL).reply(201, { client_batch_id: 'k', bills: [] });
    media = mockMatchMedia(true);
  });
  afterEach(() => {
    mock.restore();
    media.restore();
  });

  it('a group picked with the keyboard is sent as group_id alone', async () => {
    const props = makeProps();
    renderForm(props);
    await ready();
    await userEvent.keyboard('5');
    await userEvent.tab();
    await pick('Groceries');
    await save();

    await waitFor(() => expect(props.onSaved).toHaveBeenCalled());
    expect(sentBody(mock).rows).toEqual([
      { bill_date: expect.any(String) as string, amount: 5, group_id: 'g1' },
    ]);
  });

  it('typing a category under a group picks the category, not the group', async () => {
    const props = makeProps();
    renderForm(props);
    await ready();
    await userEvent.keyboard('5');
    await userEvent.tab();
    await pick('Dairy');
    await save();

    await waitFor(() => expect(props.onSaved).toHaveBeenCalled());
    expect(sentBody(mock).rows[0]).toMatchObject({ category_id: 'c1' });
    expect(sentBody(mock).rows[0]).not.toHaveProperty('group_id');
  });

  it(
    'splits a row into three parts with the keyboard and saves them',
    LONG_FLOW,
    async () => {
      const props = makeProps();
      renderForm(props);
      await ready();
      await userEvent.keyboard('100');
      await userEvent.click(
        screen.getByRole('button', { name: 'More fields, row 1' })
      );
      await userEvent.click(
        screen.getByRole('button', { name: 'Split by groups' })
      );
      await waitFor(() => expect(partField(0, 0, 'category')).toHaveFocus());
      expect(screen.getByText('Split into 2 parts')).toBeInTheDocument();

      await pick('Groceries');
      await userEvent.tab();
      await userEvent.keyboard('27');
      await userEvent.tab();
      await userEvent.keyboard('soap{Enter}');
      await waitFor(() => expect(partField(0, 1, 'category')).toHaveFocus());
      await pick('Pets');
      await userEvent.tab();
      await userEvent.keyboard('30');
      await userEvent.tab();
      await userEvent.keyboard('{Enter}');
      await waitFor(() => expect(partField(0, 2, 'category')).toHaveFocus());
      await pick('Dairy');
      await userEvent.tab();
      await userEvent.keyboard('43');
      expect(
        await screen.findByText(/Left to split: €0\.00/)
      ).toBeInTheDocument();
      // Errors from when a part was added go away once it's filled in.
      await waitFor(() =>
        expect(
          screen.queryByText(/Pick a category|Enter an amount|don't add up/)
        ).toBeNull()
      );
      expect(saveButton()).toBeEnabled();
      await save();

      await waitFor(() => expect(props.onSaved).toHaveBeenCalled());
      expect(sentBody(mock).rows).toEqual([
        {
          bill_date: expect.any(String) as string,
          amount: 100,
          parts: [
            { group_id: 'g1', amount: 27, note: 'soap' },
            { group_id: 'g2', amount: 30 },
            { category_id: 'c1', amount: 43 },
          ],
        },
      ]);
    }
  );

  it('blocks saving until the parts add up; the remainder goes to a part', async () => {
    seed([splitRow(100, [part(27), part(30, pets)])]);
    renderForm();
    expect(
      await screen.findByText(/Left to split: €43\.00/)
    ).toBeInTheDocument();
    expect(screen.getByText("1 row doesn't add up")).toBeInTheDocument();
    expect(saveButton()).toBeDisabled();

    await userEvent.click(
      screen.getByRole('button', {
        name: 'Give the remainder to part 2, row 1',
      })
    );
    await waitFor(() => expect(partField(0, 1, 'amount')).toHaveValue('73'));
    expect(saveButton()).toBeEnabled();
    expect(screen.queryByText(/doesn't add up/)).not.toBeInTheDocument();
  });

  it('an overshoot is shown and taken off the part it is given to', async () => {
    seed([splitRow(100, [part(60), part(50, pets)])]);
    renderForm();
    expect(
      await screen.findByText(/Split too much by €10\.00/)
    ).toBeInTheDocument();
    await userEvent.click(
      screen.getByRole('button', {
        name: 'Give the remainder to part 1, row 1',
      })
    );
    await waitFor(() => expect(partField(0, 0, 'amount')).toHaveValue('50'));
  });

  it('deleting down to one part gives the row back its target, amount and note', async () => {
    seed([{ ...emptyRow(), amount: 100, category: dairy, note: 'x' }]);
    renderForm();
    await ready();
    await userEvent.click(
      screen.getByRole('button', { name: 'More fields, row 1' })
    );
    await userEvent.click(
      screen.getByRole('button', { name: 'Split by groups' })
    );
    expect(partField(0, 0, 'category')).toHaveTextContent('Dairy');
    await userEvent.click(
      screen.getByRole('button', { name: 'Delete part 2, row 1' })
    );

    await waitFor(() =>
      expect(document.getElementById('manual-0-p0-category')).toBeNull()
    );
    expect(field(0, 'category')).toHaveTextContent('Dairy');
    expect(field(0, 'amount')).toHaveValue('100');
    expect(field(0, 'note')).toHaveValue('x');
  });

  // Empties the row's amount, then deletes part 2: part 1 becomes the row.
  const emptyThenUnsplit = async (first: number | null): Promise<void> => {
    seed([splitRow(100, [part(first), part(null, pets)])]);
    renderForm();
    await waitFor(() => expect(field(0, 'amount')).toHaveFocus());
    await userEvent.clear(field(0, 'amount'));
    await userEvent.tab();
    expect(await screen.findByText('Enter an amount')).toBeInTheDocument();
    await userEvent.click(
      screen.getByRole('button', { name: 'Delete part 2, row 1' })
    );
    await waitFor(() =>
      expect(document.getElementById('manual-0-p0-category')).toBeNull()
    );
  };

  it('the amount a row takes from its last part is checked again', async () => {
    await emptyThenUnsplit(27);
    expect(field(0, 'amount')).toHaveValue('27');
    await waitFor(() =>
      expect(screen.queryByText('Enter an amount')).toBeNull()
    );
    expect(field(0, 'amount')).not.toHaveAttribute('aria-invalid');
  });

  it('a zero taken from the last part says so', async () => {
    await emptyThenUnsplit(0);
    expect(
      await screen.findByText('Amount must be greater than 0')
    ).toBeInTheDocument();
  });

  it('a row left without an amount keeps its error', async () => {
    await emptyThenUnsplit(null);
    expect(screen.getByText('Enter an amount')).toBeInTheDocument();
    expect(field(0, 'amount')).toHaveAttribute('aria-invalid', 'true');
  });

  it("splitting again starts without the old parts' errors", async () => {
    seed([splitRow(100, [part(27), part(0, pets)])]);
    renderForm();
    await waitFor(() => expect(field(0, 'amount')).toHaveFocus());
    await userEvent.click(partField(0, 1, 'amount'));
    await userEvent.tab();
    await screen.findByText('Amount must be greater than 0');
    await userEvent.click(
      screen.getByRole('button', { name: 'Delete part 2, row 1' })
    );
    await userEvent.click(
      screen.getByRole('button', { name: 'More fields, row 1' })
    );
    await userEvent.click(
      screen.getByRole('button', { name: 'Split by groups' })
    );
    await waitFor(() => expect(partField(0, 0, 'category')).toHaveFocus());
    // The old errors came back through an async check: give it time to run.
    await new Promise((resolve) => setTimeout(resolve, 50));
    expect(document.querySelectorAll('[id$="-error"]')).toHaveLength(0);
  });

  // A click starts in part 1's amount, which holds a zero: an error.
  const typeZeroInPart = async (): Promise<void> => {
    seed([splitRow(100, [part(null), part(null, pets)])]);
    renderForm();
    await waitFor(() => expect(field(0, 'amount')).toHaveFocus());
    await userEvent.click(partField(0, 0, 'amount'));
    await userEvent.keyboard('0');
  };
  const ZERO_ERROR = 'Amount must be greater than 0';
  const giveToSecond = (): HTMLElement =>
    screen.getByRole('button', { name: 'Give the remainder to part 2, row 1' });

  it('a button works on the first click and leaves the field its focus', async () => {
    await typeZeroInPart();
    await userEvent.click(giveToSecond());
    await waitFor(() => expect(partField(0, 1, 'amount')).toHaveValue('100'));
    expect(partField(0, 0, 'amount')).toHaveFocus();
    expect(screen.queryByText(ZERO_ERROR)).toBeNull();

    await userEvent.tab();
    expect(await screen.findByText(ZERO_ERROR)).toBeInTheDocument();
  });

  it('a press on an icon or on Add row leaves the field its focus', async () => {
    await typeZeroInPart();
    const icon = screen
      .getByRole('button', { name: 'More fields, row 1' })
      .querySelector('svg');
    if (!icon) throw new Error('no icon');
    // False: the press was cancelled, so the browser keeps the focus.
    expect(fireEvent.mouseDown(icon)).toBe(false);
    expect(
      fireEvent.mouseDown(screen.getByRole('button', { name: 'Add row' }))
    ).toBe(false);
  });

  it('a list still opens with the mouse', async () => {
    await typeZeroInPart();
    await userEvent.click(partField(0, 1, 'category'));
    expect(
      await screen.findByRole('option', { name: 'Pets' })
    ).toBeInTheDocument();
  });

  it("the clear dialog's buttons are left alone", async () => {
    await typeZeroInPart();
    await userEvent.click(screen.getByRole('button', { name: 'Clear' }));
    const dialog = await screen.findByRole('dialog');
    const [button] = within(dialog).getAllByRole('button');
    if (!button) throw new Error('no button');
    expect(fireEvent.mouseDown(button)).toBe(true);
  });

  it('buttons work from the keyboard', async () => {
    await typeZeroInPart();
    act(() => giveToSecond().focus());
    await userEvent.keyboard('{Enter}');
    await waitFor(() => expect(partField(0, 1, 'amount')).toHaveValue('100'));
  });

  // Saves a row without a target, splits it, then deletes part 2.
  const missTargetThenUnsplit = async (
    pickTarget: () => Promise<void>
  ): Promise<void> => {
    seed([{ ...emptyRow(), amount: 100 }]);
    renderForm();
    await ready();
    await save();
    await screen.findByText('Pick a category or group');
    await userEvent.click(
      screen.getByRole('button', { name: 'More fields, row 1' })
    );
    await userEvent.click(
      screen.getByRole('button', { name: 'Split by groups' })
    );
    await waitFor(() => expect(partField(0, 0, 'category')).toHaveFocus());
    await pickTarget();
    await userEvent.click(
      screen.getByRole('button', { name: 'Delete part 2, row 1' })
    );
    await waitFor(() => expect(field(0, 'category')).toHaveFocus());
  };

  it('the target a row takes from its last part is checked again', async () => {
    await missTargetThenUnsplit(() => pick('Groceries'));
    expect(field(0, 'category')).toHaveTextContent('Groceries');
    await waitFor(() =>
      expect(screen.queryByText('Pick a category or group')).toBeNull()
    );
  });

  it('a row left without a target keeps its error', async () => {
    await missTargetThenUnsplit(() => Promise.resolve());
    await new Promise((resolve) => setTimeout(resolve, 50));
    expect(screen.getByText('Pick a category or group')).toBeInTheDocument();
  });

  it('a button takes the focus from an open list', async () => {
    await typeZeroInPart();
    await userEvent.click(partField(0, 1, 'category'));
    await screen.findByRole('option', { name: 'Pets' });
    const more = screen.getByRole('button', { name: 'More fields, row 1' });
    await userEvent.click(more);
    await waitFor(() =>
      expect(screen.queryByPlaceholderText('Search categories…')).toBeNull()
    );
    expect(more).toHaveFocus();
  });

  it('without a row amount there is no remainder and nothing is sent', async () => {
    seed([splitRow(null, [part(27), part(30, pets)])]);
    renderForm();
    await waitFor(() => expect(partField(0, 0, 'amount')).toHaveValue('27'));
    expect(screen.queryByText(/Left to split|Split too much/)).toBeNull();
    expect(screen.queryByText(/doesn't add up/)).toBeNull();
    await userEvent.click(saveButton());
    expect(await screen.findByText('Enter an amount')).toBeInTheDocument();
    await waitFor(() => expect(field(0, 'amount')).toHaveFocus());
    expect(mock.history.post).toHaveLength(0);
  });

  it("a server error on a part's group marks and focuses that part", async () => {
    seed([
      { ...emptyRow(), amount: 5, category: dairy },
      splitRow(10, [part(4), part(6, pets)]),
    ]);
    mock.onPost(BATCH_URL).reply(400, {
      message: 'Some rows are invalid',
      errors: [
        { index: 1, field: 'parts.1.group_id', message: 'Group not found' },
      ],
    });
    renderForm();
    await ready();
    await userEvent.click(saveButton());

    await waitFor(() => expect(partField(1, 1, 'category')).toHaveFocus());
    expect(partField(1, 1, 'category')).toHaveAttribute('aria-invalid', 'true');
    expect(partField(1, 0, 'category')).not.toHaveAttribute('aria-invalid');
    expect(screen.getByText('Group not found')).toBeInTheDocument();
  });

  it('on a phone the parts sit inside the card', async () => {
    media.setMatches(false);
    seed([splitRow(10, [part(4), part(6, pets)])]);
    renderForm();
    const card = await screen.findByRole('group', { name: 'Expense 1' });
    expect(
      within(card).getByRole('group', { name: 'Part 1, row 1' })
    ).toBeInTheDocument();
  });
});
