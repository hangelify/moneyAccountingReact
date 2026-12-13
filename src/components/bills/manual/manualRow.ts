import type { CategoryValue } from '@/components/categories/CategoryPicker';
import type { MarketChoice } from '@/components/markets/MarketCombobox';
import type { Currency } from '@/const/currency';
import { todayIso } from '@/lib/isoDate';

/** One typed expense: a confirmed bill with one line once saved. */
export interface ManualRow {
  bill_date: string;
  amount: number | null;
  category: CategoryValue;
  note: string;
  market: MarketChoice | null;
  /** null = the household's currency. */
  currency: Currency | null;
}

export interface ManualForm {
  client_batch_id: string;
  rows: ManualRow[];
}

/** A row field that can carry an error. */
export type ManualField =
  | 'bill_date'
  | 'amount'
  | 'category'
  | 'note'
  | 'market'
  | 'currency';

/** A blank row; date and currency carry over from `prev`. */
export function emptyRow(prev?: ManualRow): ManualRow {
  return {
    bill_date: prev?.bill_date ?? todayIso(),
    amount: null,
    category: { category: null, sub_category: null },
    note: '',
    market: null,
    currency: prev?.currency ?? null,
  };
}

/** Nothing typed: date and currency alone don't count. */
export function isEmptyRow(row: ManualRow): boolean {
  return (
    row.amount === null &&
    !row.category.category &&
    !row.category.sub_category &&
    row.note.trim() === '' &&
    row.market === null
  );
}

/** The rows to send: blank rows at the end are left out, others stay. */
export function rowsToSave(rows: ManualRow[]): ManualRow[] {
  let end = 0;
  rows.forEach((row, i) => {
    if (!isEmptyRow(row)) end = i + 1;
  });
  return rows.slice(0, end);
}

export function newManualForm(): ManualForm {
  return { client_batch_id: crypto.randomUUID(), rows: [emptyRow()] };
}
