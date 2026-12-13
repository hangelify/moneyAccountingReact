import { describe, expect, it } from 'vitest';
import { sumByCurrency, toBatchRequest } from './manualPayload';
import type { ManualRow } from './manualRow';

const row = (patch: Partial<ManualRow> = {}): ManualRow => ({
  bill_date: '2026-12-13',
  amount: 4.5,
  category: { category: { id: 'c1', name: 'Food' }, sub_category: null },
  note: '',
  market: null,
  currency: null,
  parts: [],
  ...patch,
});

describe('toBatchRequest', () => {
  it('omits empty optional fields', () => {
    expect(toBatchRequest({ client_batch_id: 'k', rows: [row()] })).toEqual({
      client_batch_id: 'k',
      rows: [{ bill_date: '2026-12-13', amount: 4.5, category_id: 'c1' }],
    });
  });

  it('sends a sub-category with its category, a trimmed note and the currency', () => {
    const req = toBatchRequest({
      client_batch_id: 'k',
      rows: [
        row({
          category: {
            category: { id: 'c1', name: 'Food' },
            sub_category: { id: 's1', name: 'Coffee', category_name: 'Food' },
          },
          note: '  latte ',
          currency: 'MDL',
        }),
      ],
    });
    expect(req.rows[0]).toEqual({
      bill_date: '2026-12-13',
      amount: 4.5,
      category_id: 'c1',
      sub_category_id: 's1',
      note: 'latte',
      currency: 'MDL',
    });
  });

  it('sends a known market by id and a new one by name', () => {
    const req = toBatchRequest({
      client_batch_id: 'k',
      rows: [
        row({ market: { id: 'm1', name: 'Lidl' } }),
        row({ market: { id: null, name: 'Kiosk' } }),
      ],
    });
    expect(req.rows[0]).toMatchObject({ market_id: 'm1' });
    expect(req.rows[0]).not.toHaveProperty('market_name');
    expect(req.rows[1]).toMatchObject({ market_name: 'Kiosk' });
    expect(req.rows[1]).not.toHaveProperty('market_id');
  });

  it('drops the trailing empty row', () => {
    const empty = row({
      amount: null,
      category: { category: null, sub_category: null },
    });
    expect(
      toBatchRequest({ client_batch_id: 'k', rows: [row(), empty] }).rows
    ).toHaveLength(1);
  });
});

describe('sumByCurrency', () => {
  it('sums in cents', () => {
    const rows = [
      row({ amount: 0.1 }),
      row({ amount: 0.2 }),
      row({ amount: 0.7 }),
    ];
    expect(sumByCurrency(rows, 'EUR')).toEqual([
      { currency: 'EUR', amount: 1 },
    ]);
  });

  it('groups by the row currency, else the household one, skipping invalid amounts', () => {
    const rows = [
      row({ amount: 120, currency: 'MDL' }),
      row({ amount: 4.5 }),
      row({ amount: null }),
      row({ amount: -1 }),
      row({ amount: 1.5, currency: 'EUR' }),
    ];
    expect(sumByCurrency(rows, 'EUR')).toEqual([
      { currency: 'MDL', amount: 120 },
      { currency: 'EUR', amount: 6 },
    ]);
  });
});

describe('toBatchRequest with groups and parts', () => {
  const groceries = { id: 'g1', name: 'Groceries' };
  const pets = { id: 'g2', name: 'Pets' };
  const dairy = { id: 'c1', name: 'Dairy' };

  it('sends a group alone for a group target', () => {
    const req = toBatchRequest({
      client_batch_id: 'k',
      rows: [
        row({
          category: { group: groceries, category: null, sub_category: null },
        }),
      ],
    });
    expect(req.rows[0]).toEqual({
      bill_date: '2026-12-13',
      amount: 4.5,
      group_id: 'g1',
    });
  });

  it('sends no group for a category picked in a grouped list', () => {
    const req = toBatchRequest({
      client_batch_id: 'k',
      rows: [
        row({ category: { group: null, category: dairy, sub_category: null } }),
      ],
    });
    expect(req.rows[0]).not.toHaveProperty('group_id');
    expect(req.rows[0]?.category_id).toBe('c1');
  });

  it('sends the parts of a split row and no target of its own', () => {
    const req = toBatchRequest({
      client_batch_id: 'k',
      rows: [
        row({
          amount: 100,
          category: { category: null, sub_category: null },
          parts: [
            {
              category: {
                group: groceries,
                category: null,
                sub_category: null,
              },
              amount: 27,
              note: '  ',
            },
            {
              category: { group: null, category: dairy, sub_category: null },
              amount: 30,
              note: '',
            },
            {
              category: { group: pets, category: null, sub_category: null },
              amount: 43,
              note: ' food ',
            },
          ],
        }),
      ],
    });
    expect(req.rows[0]).toEqual({
      bill_date: '2026-12-13',
      amount: 100,
      parts: [
        { group_id: 'g1', amount: 27 },
        { category_id: 'c1', amount: 30 },
        { group_id: 'g2', amount: 43, note: 'food' },
      ],
    });
  });
});
