import { z } from 'zod';
import {
  MAX_MANUAL_BATCH_ROWS,
  MAX_MANUAL_PARTS,
  MAX_MANUAL_TEXT,
  MAX_MONEY_AMOUNT,
  MIN_MANUAL_PARTS,
} from '@/const/bills';
import { addDays, parseIsoDate, todayIso } from '@/lib/isoDate';
import { hasTarget, remainderCents } from './manualParts';
import {
  rowsToSave,
  type ManualField,
  type ManualForm,
  type ManualPart,
  type ManualPartField,
  type ManualRow,
} from './manualRow';

const ref = z.object({ id: z.string(), name: z.string() });

const targetShape = z.object({
  category: ref.nullable(),
  sub_category: ref.extend({ category_name: z.string() }).nullable(),
  group: ref.nullable().optional(),
});

const partShape = z.object({
  category: targetShape,
  amount: z.number().nullable(),
  note: z.string(),
});

/** A row's shape only, as a draft may hold it half-typed. */
export const manualRowShape = z.object({
  bill_date: z.string(),
  amount: z.number().nullable(),
  category: targetShape,
  note: z.string(),
  market: z.object({ id: z.string().nullable(), name: z.string() }).nullable(),
  currency: z.string().nullable(),
  parts: z.array(partShape),
});

function amountProblem(amount: number | null): string | null {
  if (amount === null) return 'manual.errors.amountRequired';
  if (amount <= 0 || Number.isNaN(amount))
    return 'manual.errors.amountPositive';
  if (Math.abs(Math.round(amount * 100) - amount * 100) > 1e-6)
    return 'manual.errors.amountDecimals';
  if (amount > MAX_MONEY_AMOUNT) return 'manual.errors.amountTooLarge';
  return null;
}

function dateProblem(date: string, today: string): string | null {
  if (parseIsoDate(date) === null) return 'manual.errors.dateInvalid';
  return date > addDays(today, 1) ? 'manual.errors.dateTooLate' : null;
}

/** Each part field's problem, as an i18n key under `bills`. */
function partProblems(
  part: ManualPart
): Partial<Record<ManualPartField, string>> {
  const out: Partial<Record<ManualPartField, string>> = {};
  if (!hasTarget(part.category)) out.category = 'manual.errors.targetRequired';
  const amount = amountProblem(part.amount);
  if (amount) out.amount = amount;
  if (part.note.trim().length > MAX_MANUAL_TEXT)
    out.note = 'manual.errors.noteTooLong';
  return out;
}

// The parts as a whole: how many, and whether they add up to the row.
function partsProblem(row: ManualRow): string | null {
  const count = row.parts.length;
  if (count < MIN_MANUAL_PARTS || count > MAX_MANUAL_PARTS)
    return 'manual.errors.partsCount';
  const left = remainderCents(row);
  return left !== null && left !== 0 ? 'manual.errors.partsMismatch' : null;
}

/** Each field's problem, as an i18n key under `bills`. */
function rowProblems(
  row: ManualRow,
  today: string
): Partial<Record<ManualField, string>> {
  const out: Partial<Record<ManualField, string>> = {};
  const date = dateProblem(row.bill_date, today);
  if (date) out.bill_date = date;
  const amount = amountProblem(row.amount);
  if (amount) out.amount = amount;
  const split = row.parts.length > 0;
  const parts = split ? partsProblem(row) : null;
  if (parts) out.parts = parts;
  if (!split && !hasTarget(row.category))
    out.category = 'manual.errors.targetRequired';
  if (row.note.trim().length > MAX_MANUAL_TEXT)
    out.note = 'manual.errors.noteTooLong';
  if (row.market && row.market.name.trim().length > MAX_MANUAL_TEXT)
    out.market = 'manual.errors.marketTooLong';
  return out;
}

/** The form's rules; blank rows at the end are never an error. */
export function manualFormSchema(
  today: string = todayIso()
): z.ZodType<ManualForm, ManualForm> {
  return z
    .object({
      client_batch_id: z.string(),
      rows: z.array(manualRowShape),
    })
    .superRefine((form, ctx) => {
      const rows = form.rows;
      if (rows.length > MAX_MANUAL_BATCH_ROWS) {
        ctx.addIssue({
          code: 'custom',
          path: ['rows'],
          message: 'manual.errors.tooManyRows',
        });
      }
      rowsToSave(rows).forEach((row, index) => {
        const issue = (path: (string | number)[], message: string): void =>
          ctx.addIssue({
            code: 'custom',
            path: ['rows', index, ...path],
            message,
          });
        for (const [field, message] of Object.entries(rowProblems(row, today)))
          issue([field], message);
        row.parts.forEach((part, p) => {
          for (const [field, message] of Object.entries(partProblems(part)))
            issue(['parts', p, field], message);
        });
      });
    });
}
