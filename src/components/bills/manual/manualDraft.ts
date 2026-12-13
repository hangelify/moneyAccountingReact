import { z } from 'zod';
import type { ManualBatchRequest } from '@/types/manualBatch';
import { isEmptyRow, type ManualForm } from './manualRow';
import { manualRowShape } from './manualSchema';

/** The unsaved form, and while a save is unconfirmed, what was sent. */
export interface ManualDraft extends ManualForm {
  version: 1;
  savedAt: string;
  pending?: true;
  sent?: ManualBatchRequest;
}

type DraftInput = Omit<ManualDraft, 'version' | 'savedAt'>;

// Drafts from before HAN-176 have rows without parts.
const draftRowShape = manualRowShape.extend({
  parts: manualRowShape.shape.parts.optional(),
});

const draftShape = z.object({
  version: z.literal(1),
  client_batch_id: z.string(),
  rows: z.array(draftRowShape),
  savedAt: z.string(),
  pending: z.literal(true).optional(),
  sent: z
    .object({ client_batch_id: z.string(), rows: z.array(z.looseObject({})) })
    .optional(),
});

export function draftKey(userId: string, hid: string): string {
  return `quickExpenses:${userId}:${hid}`;
}

export function removeDraft(userId: string, hid: string): void {
  try {
    localStorage.removeItem(draftKey(userId, hid));
  } catch {
    // Storage unavailable (private mode): nothing to remove.
  }
}

/** The saved draft, or null; an unreadable one is dropped. */
export function readDraft(userId: string, hid: string): ManualDraft | null {
  let raw: string | null;
  try {
    raw = localStorage.getItem(draftKey(userId, hid));
  } catch {
    return null;
  }
  if (raw === null) return null;
  try {
    const parsed = draftShape.safeParse(JSON.parse(raw));
    // The shape is checked; `sent` rows are kept as the server got them.
    if (parsed.success) {
      const rows = parsed.data.rows.map((r) => ({
        ...r,
        parts: r.parts ?? [],
      }));
      return { ...parsed.data, rows } as unknown as ManualDraft;
    }
  } catch {
    // Not JSON: dropped below.
  }
  removeDraft(userId, hid);
  return null;
}

/** Saves the form; a lone blank row with nothing pending is no draft. */
export function writeDraft(
  userId: string,
  hid: string,
  draft: DraftInput
): void {
  const blank = draft.rows.length === 1 && draft.rows.every(isEmptyRow);
  if (blank && !draft.pending) {
    removeDraft(userId, hid);
    return;
  }
  const value: ManualDraft = {
    ...draft,
    version: 1,
    savedAt: new Date().toISOString(),
  };
  try {
    localStorage.setItem(draftKey(userId, hid), JSON.stringify(value));
  } catch {
    // Quota or private mode: the form still holds the rows.
  }
}
