import type { Currency } from '@/const/currency';
import type { CategoryValue } from '@/components/categories/CategoryPicker';
import type {
  ManualBatchPartRequest,
  ManualBatchRequest,
  ManualBatchRowRequest,
  ManualTarget,
} from '@/types/manualBatch';
import {
  rowsToSave,
  type ManualForm,
  type ManualPart,
  type ManualRow,
} from './manualRow';

/**
 * What a row or part is spent on, as the API takes it. A picked category
 * sends no group: the server would take it as a manual group.
 */
function targetFields(value: CategoryValue): ManualTarget {
  if (value.group) return { group_id: value.group.id };
  const { category, sub_category } = value;
  return {
    ...(category ? { category_id: category.id } : {}),
    ...(sub_category ? { sub_category_id: sub_category.id } : {}),
  };
}

const noteField = (note: string): { note?: string } => {
  const trimmed = note.trim();
  return trimmed ? { note: trimmed } : {};
};

function toPartRequest(part: ManualPart): ManualBatchPartRequest {
  return {
    ...targetFields(part.category),
    amount: part.amount ?? 0,
    ...noteField(part.note),
  };
}

function toRowRequest(row: ManualRow): ManualBatchRowRequest {
  const market = row.market;
  return {
    bill_date: row.bill_date,
    amount: row.amount ?? 0,
    ...(row.parts.length > 0
      ? { parts: row.parts.map(toPartRequest) }
      : targetFields(row.category)),
    ...noteField(row.note),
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
