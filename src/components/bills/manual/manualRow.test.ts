import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  emptyRow,
  isEmptyRow,
  newManualForm,
  rowsToSave,
  type ManualRow,
} from './manualRow';

const filled: ManualRow = {
  bill_date: '2026-12-01',
  amount: 4.5,
  category: { category: { id: 'c1', name: 'Food' }, sub_category: null },
  note: '',
  market: null,
  currency: 'MDL',
  parts: [],
};

describe('manualRow', () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  it('emptyRow copies date and currency from prev', () => {
    expect(emptyRow(filled)).toEqual({
      bill_date: '2026-12-01',
      amount: null,
      category: { category: null, sub_category: null },
      note: '',
      market: null,
      currency: 'MDL',
      parts: [],
    });
  });

  it('emptyRow() uses today and the household currency', () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date(2026, 11, 13, 10));
    expect(emptyRow()).toMatchObject({
      bill_date: '2026-12-13',
      currency: null,
    });
  });

  it('isEmptyRow ignores date, currency and a blank note', () => {
    expect(isEmptyRow({ ...emptyRow(filled), note: '  ' })).toBe(true);
    expect(isEmptyRow({ ...emptyRow(filled), note: 'x' })).toBe(false);
    expect(
      isEmptyRow({ ...emptyRow(filled), market: { id: null, name: 'K' } })
    ).toBe(false);
  });

  it('rowsToSave drops trailing empty rows but keeps a middle one', () => {
    const empty = emptyRow(filled);
    expect(rowsToSave([filled, empty, filled, empty, empty])).toEqual([
      filled,
      empty,
      filled,
    ]);
    expect(rowsToSave([empty])).toEqual([]);
  });

  it('newManualForm has a fresh key and one empty row', () => {
    const a = newManualForm();
    const b = newManualForm();
    expect(a.client_batch_id).not.toBe(b.client_batch_id);
    expect(a.rows).toHaveLength(1);
    expect(a.rows.every(isEmptyRow)).toBe(true);
  });
});

describe('isEmptyRow with parts', () => {
  it('is false for a split row, even with blank parts', () => {
    const blank = {
      category: { category: null, sub_category: null },
      amount: null,
      note: '',
    };
    expect(isEmptyRow({ ...emptyRow(), parts: [blank, blank] })).toBe(false);
  });

  it('a new row has no parts', () => {
    expect(emptyRow().parts).toEqual([]);
  });

  it('is false for a row with only a group picked', () => {
    expect(
      isEmptyRow({
        ...emptyRow(),
        category: {
          group: { id: 'g1', name: 'Groceries' },
          category: null,
          sub_category: null,
        },
      })
    ).toBe(false);
  });
});
