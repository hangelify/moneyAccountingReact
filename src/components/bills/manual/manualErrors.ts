import type { ApiError } from '@/auth/apiError';
import type { ManualBatchRowError } from '@/types/manualBatch';
import type { ManualField, ManualPartField } from './manualRow';

interface RowServerError {
  index: number;
  /** Set for an error in one part of a split row. */
  part?: number;
  field: ManualField | ManualPartField;
  message: string;
}

export interface MappedErrors {
  rows: RowServerError[];
  form: string[];
}

const FIELDS: Record<string, ManualField> = {
  bill_date: 'bill_date',
  amount: 'amount',
  category_id: 'category',
  sub_category_id: 'category',
  group_id: 'category',
  note: 'note',
  market_id: 'market',
  market_name: 'market',
  currency: 'currency',
  parts: 'parts',
};

const PART_FIELDS: Record<string, ManualPartField> = {
  group_id: 'category',
  category_id: 'category',
  sub_category_id: 'category',
  amount: 'amount',
  note: 'note',
};

/** A server field ("amount", "parts", "parts.1.group_id") in the form. */
function formField(
  name: string
): Pick<RowServerError, 'field' | 'part'> | null {
  const m = /^parts\.(\d+)\.(\w+)$/.exec(name);
  if (m?.[2] !== undefined) {
    const field = PART_FIELDS[m[2]];
    return field ? { part: Number(m[1]), field } : null;
  }
  const field = FIELDS[name];
  return field ? { field } : null;
}

const PIPE = /^rows\.(\d+)\.((?:parts\.\d+\.)?\w+)\s/;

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
      const field = formField(e.field);
      if (field)
        out.rows.push({ index: e.index, ...field, message: e.message });
      else out.form.push(e.message);
    }
    return out;
  }
  for (const message of err.messages) {
    const m = PIPE.exec(message);
    const field = m?.[2] === undefined ? null : formField(m[2]);
    if (m && field) out.rows.push({ index: Number(m[1]), ...field, message });
    else out.form.push(message);
  }
  return out;
}
