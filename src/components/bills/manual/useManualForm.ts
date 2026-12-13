import { useEffect, useRef, useState, type RefObject } from 'react';
import {
  useFieldArray,
  useForm,
  type UseFieldArrayReturn,
  type UseFormReturn,
} from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import type { ManualBatchRequest } from '@/types/manualBatch';
import { readDraft, writeDraft, type ManualDraft } from './manualDraft';
import { MAX_MANUAL_BATCH_ROWS } from '@/const/bills';
import { focusAmountSoon, focusPartField, rowPath } from './manualFocus';
import { splitRow } from './manualParts';
import { emptyRow, newManualForm, type ManualForm } from './manualRow';
import { manualFormSchema } from './manualSchema';

export interface ManualFormState {
  form: UseFormReturn<ManualForm>;
  rows: UseFieldArrayReturn<ManualForm, 'rows'>;
  /** The draft the form started from, if any. */
  draft: ManualDraft | null;
  /** What an unconfirmed save sent; kept in the draft with the rows. */
  pendingRef: RefObject<ManualBatchRequest | null>;
}

const DEBOUNCE_MS = 300;

// Mirrors the form into the draft; an unmount writes what's still waiting.
function useDraftMirror(
  form: UseFormReturn<ManualForm>,
  pendingRef: RefObject<ManualBatchRequest | null>,
  userId: string,
  hid: string
): void {
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | undefined;
    const flush = (): void => {
      timer = undefined;
      const sent = pendingRef.current;
      writeDraft(userId, hid, {
        ...form.getValues(),
        ...(sent ? { pending: true, sent } : {}),
      });
    };
    const sub = form.watch(() => {
      clearTimeout(timer);
      timer = setTimeout(flush, DEBOUNCE_MS);
    });
    return () => {
      sub.unsubscribe();
      if (timer !== undefined) {
        clearTimeout(timer);
        flush();
      }
    };
  }, [form, pendingRef, userId, hid]);
}

/** The rows form of one budget, started from its draft. */
export function useManualForm(userId: string, hid: string): ManualFormState {
  const [draft] = useState(() => readDraft(userId, hid));
  const form = useForm<ManualForm>({
    mode: 'onTouched',
    shouldFocusError: false,
    resolver: zodResolver(manualFormSchema()),
    defaultValues: draft
      ? { client_batch_id: draft.client_batch_id, rows: draft.rows }
      : newManualForm(),
  });
  const rows = useFieldArray({ control: form.control, name: 'rows' });
  const pendingRef = useRef(draft?.pending ? (draft.sent ?? null) : null);
  useDraftMirror(form, pendingRef, userId, hid);
  return { form, rows, draft, pendingRef };
}

/** Enter in a note moves to the next row, adding it after the last one. */
export function useRowMoves({
  form,
  rows,
}: Pick<ManualFormState, 'form' | 'rows'>): {
  addAfter: (index: number) => void;
  remove: (index: number) => void;
  split: (index: number) => void;
} {
  const count = rows.fields.length;
  return {
    addAfter: (index) => {
      const last = index === count - 1;
      if (last && count >= MAX_MANUAL_BATCH_ROWS) return;
      if (last) {
        const prev = form.getValues('rows')[index];
        rows.append(emptyRow(prev), { shouldFocus: false });
      }
      focusAmountSoon(index + 1);
    },
    remove: (index) => {
      if (count === 1) rows.update(0, emptyRow());
      else rows.remove(index);
    },
    // setValue, not rows.update: an update re-mounts the row.
    split: (index) => {
      const next = splitRow(form.getValues('rows')[index] ?? emptyRow());
      form.setValue(rowPath(index, 'category'), next.category);
      form.setValue(rowPath(index, 'parts'), next.parts);
      setTimeout(() => focusPartField(index, 0, 'category'), 0);
    },
  };
}
