import type { ApiError } from '@/auth/apiError';
import type { ManualBatchRowError } from '@/types/manualBatch';
import type { ManualField } from './manualRow';

export interface MappedErrors {
  rows: { index: number; field: ManualField; message: string }[];
  form: string[];
}

const FIELDS: Record<string, ManualField> = {
  bill_date: 'bill_date',
  amount: 'amount',
  category_id: 'category',
  sub_category_id: 'category',
  note: 'note',
  market_id: 'market',
  market_name: 'market',
  currency: 'currency',
};

const PIPE = /^rows\.(\d+)\.(\w+)\s/;

function isRowError(e: unknown): e is ManualBatchRowError {
  if (typeof e !== 'object' || e === null) return false;
  const r = e as Record<string, unknown>;
  return (
    typeof r.index === 'number' &&
    typeof r.field === 'string' &&
    typeof r.message === 'string'
  );
}

/** A refused batch's errors: per row (indexes as sent) and for the form. */
export function mapServerErrors(err: ApiError): MappedErrors {
  const out: MappedErrors = { rows: [], form: [] };
  const body = err.body as { errors?: unknown } | null;
  const listed = Array.isArray(body?.errors)
    ? body.errors.filter(isRowError)
    : [];
  if (listed.length > 0) {
    for (const e of listed) {
      const field = FIELDS[e.field];
      if (field) out.rows.push({ index: e.index, field, message: e.message });
      else out.form.push(e.message);
    }
    return out;
  }
  for (const message of err.messages) {
    const m = PIPE.exec(message);
    const field = m?.[2] === undefined ? undefined : FIELDS[m[2]];
    if (m && field) out.rows.push({ index: Number(m[1]), field, message });
    else out.form.push(message);
  }
  return out;
}
