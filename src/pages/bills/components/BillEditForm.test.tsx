import '@/i18n';
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState, type ReactElement } from 'react';
import MockAdapter from 'axios-mock-adapter';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { apiClient } from '@/auth/apiClient';
import { HouseholdTestProvider } from '@/test/household';
import type { BillEditItem, BillEdits } from '@/types/bills';
import { billEditErrors } from '../billEditErrors';
import { BillEditForm } from './BillEditForm';

function makeItem(overrides: Partial<BillEditItem>): BillEditItem {
  return {
    name: 'Bread',
    quantity: 1,
    unit: 'piece',
    weight_kg: null,
    price_per_kg: null,
    final_price: 1,
    sub_category: null,
    category: null,
    group: null,
    category_confidence: 1,
    ...overrides,
  };
}

function makeEdits(overrides: Partial<BillEdits> = {}): BillEdits {
  return {
    market_name: 'Lidl',
    bill_date: '2026-10-28',
    currency: 'EUR',
    total_amount: 7.2,
    items: [
      makeItem({ id: 'l1', name: 'MILK', final_price: 2.49 }),
      makeItem({ id: 'l2', name: 'APPLES', final_price: 4.71 }),
    ],
    fiscal_register_id: '',
    fiscal_receipt_number: '',
    purchase_time: '',
    ...overrides,
  };
}

// Keeps the edits in state the way the pages do.
function Host({
  initial,
  showErrors,
}: {
  initial: BillEdits;
  showErrors: boolean;
}): ReactElement {
  const [edits, setEdits] = useState(initial);
  return (
    <BillEditForm
      edits={edits}
      onChange={setEdits}
      {...(showErrors ? { errors: billEditErrors(edits) } : {})}
    />
  );
}

function renderForm(initial = makeEdits(), showErrors = false): void {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  render(
    <QueryClientProvider client={client}>
      <HouseholdTestProvider>
        <Host initial={initial} showErrors={showErrors} />
      </HouseholdTestProvider>
    </QueryClientProvider>
  );
}

describe('BillEditForm', () => {
  let mock: MockAdapter;
  beforeEach(() => {
    mock = new MockAdapter(apiClient);
    mock.onGet(/sub-categories/).reply(200, []);
  });
  afterEach(() => {
    mock.restore();
  });

  it('removes an item after the delete is confirmed', async () => {
    renderForm();
    await userEvent.click(
      screen.getAllByRole('button', { name: /delete item/i })[0]!
    );
    await userEvent.click(
      within(screen.getByRole('dialog')).getByRole('button', {
        name: /^confirm$/i,
      })
    );
    await waitFor(() =>
      expect(screen.queryAllByTestId('item-final-price-1')).toHaveLength(0)
    );
    expect(screen.getAllByTestId('item-final-price-0')[0]).toHaveValue('4.71');
  });

  it('adds an item with an empty price', async () => {
    renderForm();
    await userEvent.click(screen.getByRole('button', { name: /add item/i }));
    expect(screen.getAllByTestId('item-final-price-2')[0]).toHaveValue('');
  });

  it('clears the weight when the unit changes away from kg', async () => {
    const onChange = vi.fn();
    const client = new QueryClient({
      defaultOptions: { queries: { retry: false } },
    });
    const edits = makeEdits({
      items: [
        makeItem({
          id: 'l2',
          name: 'APPLES',
          unit: 'kg',
          weight_kg: 0.942,
          price_per_kg: 5,
          final_price: 4.71,
        }),
      ],
    });
    render(
      <QueryClientProvider client={client}>
        <HouseholdTestProvider>
          <BillEditForm edits={edits} onChange={onChange} />
        </HouseholdTestProvider>
      </QueryClientProvider>
    );
    await userEvent.selectOptions(
      screen.getAllByDisplayValue('kg')[0]!,
      'piece'
    );
    expect(onChange).toHaveBeenLastCalledWith(
      expect.objectContaining({
        items: [
          expect.objectContaining({
            unit: 'piece',
            weight_kg: null,
            price_per_kg: null,
          }),
        ],
      })
    );
  });

  it('warns when the items do not add up to the total', () => {
    renderForm(makeEdits({ total_amount: 9 }));
    expect(screen.getByText(/items don't match/i)).toBeInTheDocument();
  });

  it('shows no warning when the items add up', () => {
    renderForm();
    expect(screen.queryByText(/items don't match/i)).toBeNull();
  });

  describe('amount fields', () => {
    const total = (): HTMLElement => screen.getByLabelText('Total amount');
    const price = (): HTMLElement =>
      screen.getAllByTestId('item-final-price-0')[0]!;

    it('lets the total be cleared and retyped with a dot', async () => {
      renderForm();
      await userEvent.clear(total());
      expect(total()).toHaveValue('');
      await userEvent.type(total(), '12.');
      expect(total()).toHaveValue('12.');
      await userEvent.type(total(), '5');
      expect(total()).toHaveValue('12.5');
    });

    it('accepts a comma in the total', async () => {
      renderForm();
      await userEvent.clear(total());
      await userEvent.type(total(), '7,2');
      expect(total()).toHaveValue('7,2');
      // 7.2 matches the items, so the mismatch warning goes away.
      expect(screen.queryByText(/items don't match/i)).toBeNull();
    });

    it('asks for the total once it is emptied', async () => {
      renderForm();
      expect(screen.queryByText('Enter an amount')).toBeNull();
      await userEvent.clear(total());
      expect(screen.getAllByText('Enter an amount').length).toBeGreaterThan(0);
      expect(total()).toHaveAttribute('aria-invalid', 'true');
    });

    it('lets a line price be cleared and retyped with a comma', async () => {
      renderForm();
      await userEvent.clear(price());
      expect(price()).toHaveValue('');
      expect(screen.getAllByText('Enter an amount').length).toBeGreaterThan(0);
      await userEvent.type(price(), '2,5');
      expect(price()).toHaveValue('2,5');
    });

    it('asks for a quantity once it is emptied', async () => {
      renderForm();
      const qty = screen.getAllByDisplayValue('1')[0]!;
      await userEvent.clear(qty);
      expect(qty).toHaveValue('');
      expect(screen.getAllByText('Enter a quantity').length).toBeGreaterThan(0);
      expect(qty).toHaveAttribute('aria-invalid', 'true');
    });
  });

  describe('errors', () => {
    const fields = (name: string): HTMLElement[] => [
      ...document.querySelectorAll<HTMLElement>(`[data-bill-field="${name}"]`),
    ];

    it.each<[string, Partial<BillEdits>, string]>([
      ['bill_date', { bill_date: '' }, 'Enter a date'],
      ['total_amount', { total_amount: 0 }, 'The total must be more than 0'],
      [
        'fiscal_register_id',
        { fiscal_register_id: 'x'.repeat(65) },
        'Up to 64 characters',
      ],
      [
        'fiscal_receipt_number',
        { fiscal_receipt_number: 'x'.repeat(65) },
        'Up to 64 characters',
      ],
      ['purchase_time', { purchase_time: '25:00' }, 'Enter the time as HH:MM'],
      [
        'items.0.name',
        { items: [makeItem({ name: '' })] },
        'Enter a name or pick a category',
      ],
      [
        'items.0.quantity',
        { items: [makeItem({ quantity: null })] },
        'Enter a quantity',
      ],
      [
        'items.0.final_price',
        { items: [makeItem({ final_price: null })] },
        'Enter an amount',
      ],
    ])('describes %s', (name, patch, text) => {
      renderForm(makeEdits(patch), true);
      const found = fields(name);
      // A line field is in the desktop row and in the phone card.
      expect(found).toHaveLength(name.startsWith('items') ? 2 : 1);
      for (const el of found) {
        expect(el).toHaveAttribute('aria-invalid', 'true');
        expect(el).toHaveAccessibleDescription(text);
      }
    });

    it('asks for an item next to Add item', () => {
      renderForm(makeEdits({ items: [] }), true);
      const add = screen.getByRole('button', { name: /add item/i });
      expect(fields('items')).toEqual([add]);
      expect(add).toHaveAccessibleDescription('Add at least one item');
    });

    it('marks nothing without errors', () => {
      renderForm(makeEdits({ bill_date: '', total_amount: 0, items: [] }));
      expect(document.querySelector('[aria-invalid="true"]')).toBeNull();
      expect(screen.queryByText('Add at least one item')).toBeNull();
    });
  });

  describe('currency', () => {
    const currencySelect = (): HTMLSelectElement =>
      screen.getByLabelText<HTMLSelectElement>(/^currency$/i);

    it('lists grouped currencies', () => {
      renderForm();
      expect(currencySelect().value).toBe('EUR');
      expect(currencySelect().querySelector('optgroup')).not.toBeNull();
    });

    it('can be cleared to the empty option', async () => {
      renderForm();
      await userEvent.selectOptions(currencySelect(), '');
      expect(currencySelect().value).toBe('');
      expect(currencySelect().selectedOptions[0]?.text).toBe('—');
    });

    it('shows the empty option for an unknown code', () => {
      renderForm(makeEdits({ currency: 'XXX' }));
      expect(currencySelect().selectedOptions[0]?.text).toBe('—');
    });
  });
});
