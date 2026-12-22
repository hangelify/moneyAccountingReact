import { describe, expect, it } from 'vitest';
import type { CategoryValue } from '@/components/categories/CategoryPicker';
import { manualFormSchema } from './manualSchema';
import {
  emptyRow,
  type ManualForm,
  type ManualPart,
  type ManualRow,
} from './manualRow';

const TODAY = '2026-12-13';
const row = (patch: Partial<ManualRow> = {}): ManualRow => ({
  bill_date: TODAY,
  amount: 4.5,
  category: { category: { id: 'c1', name: 'Food' }, sub_category: null },
  note: '',
  market: null,
  currency: null,
  parts: [],
  ...patch,
});

function errorsOf(rows: ManualRow[]): Record<string, string> {
  const form: ManualForm = { client_batch_id: 'k', rows };
  const res = manualFormSchema(TODAY).safeParse(form);
  if (res.success) return {};
  return Object.fromEntries(
    res.error.issues.map((i) => [i.path.join('.'), i.message])
  );
}

describe('manualFormSchema', () => {
  it('accepts a valid row and tomorrow', () => {
    expect(errorsOf([row(), row({ bill_date: '2026-12-14' })])).toEqual({});
  });

  it.each([
    [{ amount: null }, 'rows.0.amount', 'manual.errors.amountRequired'],
    [{ amount: 0 }, 'rows.0.amount', 'manual.errors.amountPositive'],
    [{ amount: 1.234 }, 'rows.0.amount', 'manual.errors.amountDecimals'],
    [{ amount: 1e12 + 1 }, 'rows.0.amount', 'manual.errors.amountTooLarge'],
    [
      { category: { category: null, sub_category: null } },
      'rows.0.category',
      'manual.errors.targetRequired',
    ],
    [
      { bill_date: '2026-12-15' },
      'rows.0.bill_date',
      'manual.errors.dateTooLate',
    ],
    [
      { bill_date: '2026-02-30' },
      'rows.0.bill_date',
      'manual.errors.dateInvalid',
    ],
    [{ note: 'x'.repeat(256) }, 'rows.0.note', 'manual.errors.noteTooLong'],
    [
      { market: { id: null, name: 'm'.repeat(256) } },
      'rows.0.market',
      'manual.errors.marketTooLong',
    ],
  ])('%o → %s %s', (patch, path, message) => {
    expect(errorsOf([row(patch as Partial<ManualRow>)])[path]).toBe(message);
  });

  it('a 255-char note after trim is fine', () => {
    expect(errorsOf([row({ note: ` ${'x'.repeat(255)} ` })])).toEqual({});
  });

  it('ignores a trailing empty row but not a middle one', () => {
    const empty = emptyRow(row());
    expect(errorsOf([row(), empty])).toEqual({});
    expect(errorsOf([row(), empty, row()])).toMatchObject({
      'rows.1.amount': 'manual.errors.amountRequired',
      'rows.1.category': 'manual.errors.targetRequired',
    });
  });

  it('refuses more than 50 rows', () => {
    expect(errorsOf(Array.from({ length: 51 }, () => row())).rows).toBe(
      'manual.errors.tooManyRows'
    );
  });
});

describe('manualFormSchema with parts', () => {
  const groceries = {
    group: { id: 'g1', name: 'Groceries' },
    category: null,
    sub_category: null,
  };
  const noTarget: CategoryValue = { category: null, sub_category: null };
  const part = (
    amount: number | null,
    category: CategoryValue = groceries
  ): ManualPart => ({
    category,
    amount,
    note: '',
  });

  it('accepts a group-only row', () => {
    expect(errorsOf([row({ category: groceries })])).toEqual({});
  });

  it('accepts a split row that adds up, with no target of its own', () => {
    expect(
      errorsOf([
        row({
          amount: 100,
          category: noTarget,
          parts: [part(27), part(30), part(43)],
        }),
      ])
    ).toEqual({});
  });

  it('flags parts that miss the amount by a cent', () => {
    expect(
      errorsOf([
        row({
          amount: 100,
          category: noTarget,
          parts: [part(27), part(30), part(42.99)],
        }),
      ])
    ).toEqual({ 'rows.0.parts': 'manual.errors.partsMismatch' });
  });

  it("flags a part's missing target and amount", () => {
    expect(
      errorsOf([
        row({
          amount: 100,
          category: noTarget,
          parts: [part(100), part(null, noTarget)],
        }),
      ])
    ).toEqual({
      'rows.0.parts.1.category': 'manual.errors.targetRequired',
      'rows.0.parts.1.amount': 'manual.errors.amountRequired',
    });
  });
});
