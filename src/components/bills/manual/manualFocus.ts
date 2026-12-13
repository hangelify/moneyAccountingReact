import type { FieldErrors } from 'react-hook-form';
import type { ManualField, ManualForm, ManualRow } from './manualRow';

/** A row field's path in the form. */
export function rowPath<F extends keyof ManualRow>(
  index: number,
  field: F
): `rows.${number}.${F}` {
  return `rows.${String(index)}.${field}` as `rows.${number}.${F}`;
}

/** The DOM id of a row's field. */
export function fieldId(index: number, field: ManualField): string {
  return `manual-${String(index)}-${field}`;
}

export function focusField(index: number, field: ManualField): void {
  document.getElementById(fieldId(index, field))?.focus();
}

/** Focuses a row's amount once the row has rendered. */
export function focusAmountSoon(index: number): void {
  setTimeout(() => focusField(index, 'amount'), 0);
}

const ORDER: ManualField[] = [
  'bill_date',
  'amount',
  'category',
  'note',
  'market',
  'currency',
];

/** A row field's error message, if it has one. */
export function rowError(
  errors: FieldErrors<ManualForm>,
  index: number,
  field: ManualField
): string | undefined {
  const row = errors.rows?.[index] as
    | Partial<Record<ManualField, { message?: string }>>
    | undefined;
  return row?.[field]?.message;
}

/** The first field with an error, in visual order. */
export function firstError(
  errors: FieldErrors<ManualForm>,
  count: number
): { index: number; field: ManualField } | null {
  for (let index = 0; index < count; index++) {
    const field = ORDER.find((f) => rowError(errors, index, f));
    if (field) return { index, field };
  }
  return null;
}
