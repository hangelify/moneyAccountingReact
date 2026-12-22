import type { BillEditItem, BillEdits } from '@/types/bills';
import { receiptFieldErrors } from './buildConfirmPayload';

type LineField = 'name' | 'quantity' | 'weight_kg' | 'final_price';

export type BillField =
  | 'bill_date'
  | 'total_amount'
  | 'fiscal_register_id'
  | 'fiscal_receipt_number'
  | 'purchase_time'
  | 'items'
  | `items.${number}.${LineField}`;

export type BillErrorCode =
  | 'date'
  | 'amount'
  | 'total'
  | 'receiptId'
  | 'time'
  | 'noItems'
  | 'lineName'
  | 'quantity'
  | 'weight';

export interface BillEditError {
  field: BillField;
  code: BillErrorCode;
}

export function lineField(index: number, field: LineField): BillField {
  return `items.${index.toString()}.${field}` as BillField;
}

function headerErrors(edits: BillEdits): BillEditError[] {
  const errors: BillEditError[] = [];
  if (!/^\d{4}-\d{2}-\d{2}$/.test(edits.bill_date)) {
    errors.push({ field: 'bill_date', code: 'date' });
  }
  if (edits.total_amount === null) {
    errors.push({ field: 'total_amount', code: 'amount' });
  } else if (Math.round(edits.total_amount * 100) <= 0) {
    // Rounded as it is sent.
    errors.push({ field: 'total_amount', code: 'total' });
  }
  for (const field of receiptFieldErrors(edits)) {
    errors.push({
      field,
      code: field === 'purchase_time' ? 'time' : 'receiptId',
    });
  }
  return errors;
}

// The server needs a name, a category or a manual group to create a line.
function canName(item: BillEditItem): boolean {
  return (
    Boolean(item.id) ||
    item.name.trim() !== '' ||
    item.sub_category !== null ||
    item.category !== null ||
    item.group?.manual === true
  );
}

function lineErrors(item: BillEditItem, index: number): BillEditError[] {
  const errors: BillEditError[] = [];
  if (!canName(item)) {
    errors.push({ field: lineField(index, 'name'), code: 'lineName' });
  }
  if (item.quantity === null) {
    errors.push({ field: lineField(index, 'quantity'), code: 'quantity' });
  }
  // Zero is left out of the request; anything else is sent rounded.
  if (item.weight_kg && Math.round(item.weight_kg * 1000) <= 0) {
    errors.push({ field: lineField(index, 'weight_kg'), code: 'weight' });
  }
  // Zero is a part of a set, a negative price a discount line.
  if (item.final_price === null) {
    errors.push({ field: lineField(index, 'final_price'), code: 'amount' });
  }
  return errors;
}

/**
 * What the confirm and update endpoints would reject, in the order the
 * fields are on screen. Empty when the bill can be sent.
 */
export function billEditErrors(edits: BillEdits): BillEditError[] {
  return [
    ...headerErrors(edits),
    ...(edits.items.length === 0
      ? [{ field: 'items', code: 'noItems' } as const]
      : edits.items.flatMap(lineErrors)),
  ];
}

export function errorCode(
  errors: BillEditError[],
  field: BillField
): BillErrorCode | undefined {
  return errors.find((e) => e.field === field)?.code;
}
