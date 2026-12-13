import { z } from 'zod';
import {
  MAX_MANUAL_BATCH_ROWS,
  MAX_MANUAL_TEXT,
  MAX_MONEY_AMOUNT,
} from '@/const/bills';
import { addDays, parseIsoDate, todayIso } from '@/lib/isoDate';
import {
  rowsToSave,
  type ManualField,
  type ManualForm,
  type ManualRow,
} from './manualRow';

const ref = z.object({ id: z.string(), name: z.string() });

/** A row's shape only, as a draft may hold it half-typed. */
export const manualRowShape = z.object({
  bill_date: z.string(),
  amount: z.number().nullable(),
  category: z.object({
    category: ref.nullable(),
    sub_category: ref.extend({ category_name: z.string() }).nullable(),
  }),
  note: z.string(),
  market: z.object({ id: z.string().nullable(), name: z.string() }).nullable(),
  currency: z.string().nullable(),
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
  if (!row.category.category) out.category = 'manual.errors.categoryRequired';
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
        for (const [field, message] of Object.entries(
          rowProblems(row, today)
        )) {
          ctx.addIssue({
            code: 'custom',
            path: ['rows', index, field],
            message,
          });
        }
      });
    });
}
