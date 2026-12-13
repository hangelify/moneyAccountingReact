import { MAX_MANUAL_PARTS } from '@/const/bills';
import type { FieldErrors } from 'react-hook-form';
import type {
  ManualField,
  ManualForm,
  ManualPart,
  ManualPartField,
  ManualRow,
} from './manualRow';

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

/** A part field's path in the form. */
export function partPath<F extends keyof ManualPart>(
  index: number,
  part: number,
  field: F
): `rows.${number}.parts.${number}.${F}` {
  return `rows.${String(index)}.parts.${String(part)}.${field}` as `rows.${number}.parts.${number}.${F}`;
}

/** The DOM id of a part's field. */
export function partFieldId(
  index: number,
  part: number,
  field: ManualPartField
): string {
  return `manual-${String(index)}-p${String(part)}-${field}`;
}

export function focusField(index: number, field: ManualField): void {
  // The parts as a whole: their first target.
  const id =
    field === 'parts'
      ? partFieldId(index, 0, 'category')
      : fieldId(index, field);
  document.getElementById(id)?.focus();
}

export function focusPartField(
  index: number,
  part: number,
  field: ManualPartField
): void {
  document.getElementById(partFieldId(index, part, field))?.focus();
}

/** Focuses a row's amount once the row has rendered. */
export function focusAmountSoon(index: number): void {
  setTimeout(() => focusField(index, 'amount'), 0);
}

const ORDER: ManualField[] = [
  'bill_date',
  'amount',
  'category',
  'parts',
  'note',
  'market',
  'currency',
];

type Message = { message?: string } | undefined;
type RowErrors = Partial<Record<Exclude<ManualField, 'parts'>, Message>> & {
  parts?:
    | (Message & { root?: Message })
    | (Partial<Record<ManualPartField, Message>> | undefined)[];
};

const rowErrors = (
  errors: FieldErrors<ManualForm>,
  index: number
): RowErrors | undefined => errors.rows?.[index];

/** A row field's error message, if it has one; 'parts': their sum. */
export function rowError(
  errors: FieldErrors<ManualForm>,
  index: number,
  field: ManualField
): string | undefined {
  const row = rowErrors(errors, index);
  if (field !== 'parts') return row?.[field]?.message;
  const parts = row?.parts;
  if (!parts || Array.isArray(parts)) return undefined;
  return parts.root?.message ?? parts.message;
}

/** A part field's error message, if it has one. */
export function partError(
  errors: FieldErrors<ManualForm>,
  index: number,
  part: number,
  field: ManualPartField
): string | undefined {
  const parts = rowErrors(errors, index)?.parts;
  // A field array keeps a root error next to the items: index into it.
  const item = (
    parts as
      | Record<number, Partial<Record<ManualPartField, Message>>>
      | undefined
  )?.[part];
  return item?.[field]?.message;
}

const PART_ORDER: ManualPartField[] = ['category', 'amount', 'note'];

export interface FirstError {
  index: number;
  field: ManualField | ManualPartField;
  part?: number;
}

// The first part field with an error, in visual order.
function firstPartError(
  errors: FieldErrors<ManualForm>,
  index: number
): FirstError | null {
  if (!rowErrors(errors, index)?.parts) return null;
  for (let part = 0; part < MAX_MANUAL_PARTS; part++) {
    const field = PART_ORDER.find((f) => partError(errors, index, part, f));
    if (field) return { index, part, field };
  }
  return null;
}

// A row's first error: a part's field comes before the parts' sum.
function firstInRow(
  errors: FieldErrors<ManualForm>,
  index: number
): FirstError | null {
  for (const field of ORDER) {
    const inPart = field === 'parts' ? firstPartError(errors, index) : null;
    if (inPart) return inPart;
    if (rowError(errors, index, field)) return { index, field };
  }
  return null;
}

/** The first field with an error, in visual order; parts after the target. */
export function firstError(
  errors: FieldErrors<ManualForm>,
  count: number
): FirstError | null {
  for (let index = 0; index < count; index++) {
    const found = firstInRow(errors, index);
    if (found) return found;
  }
  return null;
}

/** Focuses a field an error was found or reported on. */
export function focusError(e: FirstError): void {
  if (e.part !== undefined && e.field !== 'parts')
    focusPartField(e.index, e.part, e.field as ManualPartField);
  else focusField(e.index, e.field);
}

/** Focuses the first field with an error, if any. */
export function focusFirstError(
  errors: FieldErrors<ManualForm>,
  count: number
): void {
  const first = firstError(errors, count);
  if (first) focusError(first);
}
