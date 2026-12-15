import { describe, it, expect } from 'vitest';
import type { BillEditItem, BillEdits } from '@/types/bills';
import { billEditErrors, errorCode, lineField } from './billEditErrors';

const line = (patch: Partial<BillEditItem> = {}): BillEditItem => ({
  id: 'l1',
  name: 'MILK',
  quantity: 1,
  unit: 'piece',
  weight_kg: null,
  price_per_kg: null,
  final_price: 2.49,
  sub_category: null,
  category: null,
  group: null,
  category_confidence: 1,
  ...patch,
});

// A line the user added: it has no id yet.
const newLine = (patch: Partial<BillEditItem> = {}): BillEditItem => {
  const { id: _id, ...rest } = line({ name: '  ', ...patch });
  return rest;
};

const edits = (patch: Partial<BillEdits> = {}): BillEdits => ({
  market_name: 'Lidl',
  bill_date: '2026-10-28',
  currency: 'EUR',
  total_amount: 7.2,
  items: [line(), line({ id: 'l2' })],
  fiscal_register_id: '',
  fiscal_receipt_number: '',
  purchase_time: '',
  ...patch,
});

describe('billEditErrors', () => {
  it('finds nothing wrong with a filled bill', () => {
    expect(billEditErrors(edits())).toEqual([]);
  });

  it.each<[string, Partial<BillEdits>, string, string]>([
    ['no date', { bill_date: '' }, 'bill_date', 'date'],
    ['an empty total', { total_amount: null }, 'total_amount', 'amount'],
    ['a zero total', { total_amount: 0 }, 'total_amount', 'total'],
    [
      'a total that rounds to 0',
      { total_amount: 0.004 },
      'total_amount',
      'total',
    ],
    ['a negative total', { total_amount: -1 }, 'total_amount', 'total'],
    [
      'a long register id',
      { fiscal_register_id: 'x'.repeat(65) },
      'fiscal_register_id',
      'receiptId',
    ],
    [
      'a long receipt number',
      { fiscal_receipt_number: 'x'.repeat(65) },
      'fiscal_receipt_number',
      'receiptId',
    ],
    ['a bad time', { purchase_time: '25:00' }, 'purchase_time', 'time'],
    ['no lines', { items: [] }, 'items', 'noItems'],
    [
      'a line without a price',
      { items: [line(), line({ final_price: null })] },
      'items.1.final_price',
      'amount',
    ],
    [
      'a line without a quantity',
      { items: [line({ quantity: null })] },
      'items.0.quantity',
      'quantity',
    ],
    [
      'a new line with neither a name nor a category',
      { items: [line(), newLine()] },
      'items.1.name',
      'lineName',
    ],
    [
      // Only a manual group reaches the server.
      "a new line with only its category's group",
      {
        items: [newLine({ group: { id: 'g1', name: 'Food', manual: false } })],
      },
      'items.0.name',
      'lineName',
    ],
    [
      'a negative weight',
      { items: [line({ unit: 'kg', weight_kg: -0.5 })] },
      'items.0.weight_kg',
      'weight',
    ],
    [
      'a weight that rounds to 0',
      { items: [line({ unit: 'kg', weight_kg: 0.0004 })] },
      'items.0.weight_kg',
      'weight',
    ],
  ])('reports %s', (_, patch, field, code) => {
    expect(billEditErrors(edits(patch))).toEqual([{ field, code }]);
  });

  // It is left out of the request.
  it('accepts a weight of 0', () => {
    const items = [line({ unit: 'kg', weight_kg: 0 })];
    expect(billEditErrors(edits({ items }))).toEqual([]);
  });

  it.each([0, -2])('accepts a line price of %d', (final_price) => {
    expect(billEditErrors(edits({ items: [line({ final_price })] }))).toEqual(
      []
    );
  });

  it.each<[string, BillEditItem]>([
    ['a stored line without a name', line({ name: '' })],
    ['a new line with a name', newLine({ name: 'BREAD' })],
    [
      'a new line with a category',
      newLine({ category: { id: 'c1', name: 'Dairy' } }),
    ],
    [
      'a new line with a sub-category',
      newLine({
        sub_category: { id: 's1', name: 'Milk', category_name: 'Dairy' },
      }),
    ],
    [
      'a new line with a manual group',
      newLine({ group: { id: 'g2', name: 'Pets', manual: true } }),
    ],
  ])('accepts %s', (_, item) => {
    expect(billEditErrors(edits({ items: [item] }))).toEqual([]);
  });

  it('lists errors in the order the fields are on screen', () => {
    const header = {
      bill_date: '',
      total_amount: null,
      fiscal_register_id: 'x'.repeat(65),
      fiscal_receipt_number: 'x'.repeat(65),
      purchase_time: '9',
    };
    const fields = (patch: Partial<BillEdits>): string[] =>
      billEditErrors(edits({ ...header, ...patch })).map((e) => e.field);
    const top = [
      'bill_date',
      'total_amount',
      'fiscal_register_id',
      'fiscal_receipt_number',
      'purchase_time',
    ];
    expect(fields({ items: [] })).toEqual([...top, 'items']);
    expect(
      fields({ items: [newLine({ quantity: null, final_price: null })] })
    ).toEqual([
      ...top,
      'items.0.name',
      'items.0.quantity',
      'items.0.final_price',
    ]);
  });
});

describe('errorCode', () => {
  it("finds a field's error", () => {
    const errors = billEditErrors(edits({ items: [line({ quantity: null })] }));
    expect(errorCode(errors, lineField(0, 'quantity'))).toBe('quantity');
    expect(errorCode(errors, 'total_amount')).toBeUndefined();
  });
});
