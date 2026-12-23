import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type MockAdapter from 'axios-mock-adapter';
import { mockMatchMedia } from '@/test/matchMedia';
import { field, newMock, partField, ready, renderForm } from './manualTestKit';

// The visible label of a field, tied to it by `for`.
const labelOf = (el: HTMLElement): HTMLLabelElement | null =>
  document.querySelector<HTMLLabelElement>(`label[for="${el.id}"]`);

describe('ManualExpensesForm on a phone (cards)', () => {
  let mock: MockAdapter;
  let media: ReturnType<typeof mockMatchMedia>;

  beforeEach(() => {
    localStorage.clear();
    mock = newMock();
    media = mockMatchMedia(false);
  });
  afterEach(() => {
    mock.restore();
    media.restore();
  });

  it('shows a visible label over every field of the card', async () => {
    renderForm();
    await ready();
    await userEvent.click(
      screen.getByRole('button', { name: 'More fields, row 1' })
    );

    const expected = {
      bill_date: 'Date',
      amount: 'Amount',
      category: 'Category',
      note: 'Note',
      market: 'Market',
      currency: 'Currency',
    };
    for (const [name, text] of Object.entries(expected))
      expect(labelOf(field(0, name))).toHaveTextContent(text);
  });

  it("labels a split row's part fields", async () => {
    renderForm();
    await ready();
    await userEvent.click(
      screen.getByRole('button', { name: 'More fields, row 1' })
    );
    await userEvent.click(
      screen.getByRole('button', { name: 'Split by groups' })
    );

    expect(labelOf(partField(0, 0, 'category'))).toHaveTextContent('Category');
    expect(labelOf(partField(0, 0, 'amount'))).toHaveTextContent('Amount');
    expect(labelOf(partField(0, 0, 'note'))).toHaveTextContent('Note');
  });

  it("puts the card's title and its buttons in a header above the fields", async () => {
    renderForm();
    await ready();
    const card = screen.getByRole('group', { name: 'Expense 1' });
    const header = within(card).getByText('Expense 1').parentElement;
    if (!header) throw new Error('no header');

    expect(
      within(header).getByRole('button', { name: 'More fields, row 1' })
    ).toBeInTheDocument();
    expect(
      within(header).getByRole('button', { name: 'Delete row 1' })
    ).toBeInTheDocument();
    expect(header.compareDocumentPosition(field(0, 'amount'))).toBe(
      Node.DOCUMENT_POSITION_FOLLOWING
    );
  });
});

describe('ManualExpensesForm on a wide screen (table)', () => {
  let mock: MockAdapter;
  let media: ReturnType<typeof mockMatchMedia>;

  beforeEach(() => {
    localStorage.clear();
    mock = newMock();
    media = mockMatchMedia(true);
  });
  afterEach(() => {
    mock.restore();
    media.restore();
  });

  it('keeps the column headers and adds no labels to the fields', async () => {
    renderForm();
    await ready();

    expect(screen.getByRole('columnheader', { name: 'Amount' })).toBeVisible();
    expect(labelOf(field(0, 'amount'))).toBeNull();
    expect(labelOf(field(0, 'bill_date'))).toBeNull();
  });
});
