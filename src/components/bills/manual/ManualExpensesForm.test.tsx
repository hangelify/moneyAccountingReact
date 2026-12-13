import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type MockAdapter from 'axios-mock-adapter';
import { mockMatchMedia } from '@/test/matchMedia';
import { readDraft, writeDraft } from './manualDraft';
import { emptyRow } from './manualRow';
import {
  BATCH_URL,
  field,
  makeProps,
  newMock,
  ready,
  renderForm,
  sentBody,
  typeRow,
} from './manualTestKit';

// A whole keyboard flow; under a full parallel run it can pass 5 s.
const LONG_FLOW = { timeout: 15_000 };

describe('ManualExpensesForm', () => {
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

  it('Enter in the note adds a row with the previous date and currency and focuses its amount', async () => {
    writeDraft('u1', 'hh-1', {
      client_batch_id: 'k1',
      rows: [
        { ...emptyRow(), bill_date: '2026-12-01', currency: 'MDL', amount: 2 },
      ],
    });
    renderForm();
    await ready();
    await userEvent.click(field(0, 'note'));
    await userEvent.keyboard('coffee{Enter}');

    await waitFor(() => expect(field(1, 'amount')).toHaveFocus());
    expect(field(1, 'bill_date')).toHaveValue('2026-12-01');
    await waitFor(() =>
      expect(readDraft('u1', 'hh-1')?.rows[1]?.currency).toBe('MDL')
    );
  });

  it('typing "4,5" saves 4.5; Ctrl+Enter submits and the payload omits empty optionals', async () => {
    const props = makeProps();
    renderForm(props);
    await ready();
    await typeRow('4,5', 'Dairy', '');
    await userEvent.keyboard('{Control>}{Enter}{/Control}');

    await waitFor(() => expect(props.onSaved).toHaveBeenCalled());
    const body = sentBody(mock);
    expect(body.rows).toEqual([
      {
        bill_date: expect.any(String) as string,
        amount: 4.5,
        category_id: 'c1',
      },
    ]);
  });

  it('shows errors for a missing category and a zero amount; a trailing empty row is ignored', async () => {
    renderForm();
    await ready();
    await userEvent.keyboard('0');
    await userEvent.click(field(0, 'note'));
    await userEvent.keyboard('x{Enter}');
    await waitFor(() => expect(field(1, 'amount')).toHaveFocus());
    await userEvent.keyboard('{Control>}{Enter}{/Control}');

    expect(
      await screen.findByText('Amount must be greater than 0')
    ).toBeInTheDocument();
    expect(screen.getByText('Pick a category or group')).toBeInTheDocument();
    expect(screen.getAllByText(/must be|Pick a/)).toHaveLength(2);
    expect(mock.history.post).toHaveLength(0);
  });

  it('restores the draft after unmount and remount, per user and household', async () => {
    const first = renderForm();
    await ready();
    await userEvent.keyboard('7');
    await waitFor(() =>
      expect(readDraft('u1', 'hh-1')?.rows[0]?.amount).toBe(7)
    );
    first.unmount();

    const again = renderForm();
    await waitFor(() => expect(field(0, 'amount')).toHaveValue('7'));
    again.unmount();

    renderForm(makeProps({ hid: 'hh-2' }));
    await waitFor(() => expect(field(0, 'amount')).toHaveValue(''));
  });

  it('Clear asks, then empties the rows and removes the draft', async () => {
    renderForm();
    await ready();
    await userEvent.keyboard('7');
    await waitFor(() => expect(readDraft('u1', 'hh-1')).not.toBeNull());
    await userEvent.click(screen.getByRole('button', { name: 'Clear' }));
    const dialog = await screen.findByRole('dialog', {
      name: 'Clear all rows?',
    });
    await userEvent.click(
      within(dialog).getByRole('button', { name: 'Clear' })
    );

    await waitFor(() => expect(field(0, 'amount')).toHaveValue(''));
    expect(readDraft('u1', 'hh-1')).toBeNull();
  });

  it('shows the totals per currency', async () => {
    writeDraft('u1', 'hh-1', {
      client_batch_id: 'k1',
      rows: [
        { ...emptyRow(), amount: 4.5 },
        { ...emptyRow(), amount: 120, currency: 'MDL' },
      ],
    });
    renderForm();
    expect(
      await screen.findByText(/Total: €4\.50 · MDL\s?120\.00/)
    ).toBeInTheDocument();
  });

  it('phone layout renders rows as cards', async () => {
    media.setMatches(false);
    renderForm();
    await ready();
    expect(screen.queryByRole('table')).not.toBeInTheDocument();
    expect(
      screen.getByRole('group', { name: 'Expense 1' })
    ).toBeInTheDocument();
  });

  it('five rows typed and saved without the mouse', LONG_FLOW, async () => {
    const props = makeProps();
    renderForm(props);
    await ready();
    for (let i = 0; i < 5; i++) {
      await typeRow(
        `${String(i + 1)}.5`,
        i % 2 ? 'Snacks' : 'Dairy',
        `n${String(i)}`
      );
      if (i < 4) {
        await userEvent.keyboard('{Enter}');
        await waitFor(() => expect(field(i + 1, 'amount')).toHaveFocus());
      }
    }
    await userEvent.keyboard('{Control>}{Enter}{/Control}');

    await waitFor(() => expect(props.onSaved).toHaveBeenCalled());
    const body = sentBody(mock);
    expect(body.rows).toHaveLength(5);
    expect(body.rows[3]).toMatchObject({
      amount: 4.5,
      category_id: 'c2',
      note: 'n3',
    });
  });
});
