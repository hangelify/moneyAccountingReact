import type { Currency } from '@/const/currency';
import type {
  ManualBatchRequest,
  ManualBatchRowRequest,
} from '@/types/manualBatch';
import { rowsToSave, type ManualForm, type ManualRow } from './manualRow';

/** What a row is spent on, as the API takes it. HAN-176 adds groups here. */
export function rowTarget(
  row: ManualRow
): Pick<ManualBatchRowRequest, 'category_id' | 'sub_category_id'> {
  const { category, sub_category } = row.category;
  return {
    ...(category ? { category_id: category.id } : {}),
    ...(sub_category ? { sub_category_id: sub_category.id } : {}),
  };
}

function toRowRequest(row: ManualRow): ManualBatchRowRequest {
  const note = row.note.trim();
  const market = row.market;
  return {
    bill_date: row.bill_date,
    amount: row.amount ?? 0,
    ...rowTarget(row),
    ...(note ? { note } : {}),
    ...(market?.id ? { market_id: market.id } : {}),
    ...(market?.id === null ? { market_name: market.name.trim() } : {}),
    ...(row.currency ? { currency: row.currency } : {}),
  };
}

/** The request for a validated form; blank rows at the end are left out. */
export function toBatchRequest(form: ManualForm): ManualBatchRequest {
  return {
    client_batch_id: form.client_batch_id,
    rows: rowsToSave(form.rows).map(toRowRequest),
  };
}

/** Totals of the valid amounts per currency, summed in cents. */
export function sumByCurrency(
  rows: ManualRow[],
  householdCurrency: Currency
): { currency: Currency; amount: number }[] {
  const cents = new Map<Currency, number>();
  for (const row of rows) {
    if (row.amount === null || row.amount <= 0) continue;
    const currency = row.currency ?? householdCurrency;
    cents.set(
      currency,
      (cents.get(currency) ?? 0) + Math.round(row.amount * 100)
    );
  }
  return [...cents].map(([currency, c]) => ({ currency, amount: c / 100 }));
}
