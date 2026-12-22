import type { BillBatchItem } from '@/types/bills';

export type BatchChip =
  | 'queued'
  | 'waiting'
  | 'processing'
  | 'done'
  | 'failed'
  | 'viewed'
  | 'confirmed'
  | 'duplicate'
  | 'possibleDuplicate'
  | 'discarded';

/**
 * The chip of a bell row: what became of the bill first, then the
 * item's own progress. `viewed` is the client-only Review mark.
 */
export function batchItemChip(
  item: BillBatchItem,
  opts: { waiting: boolean; viewed: boolean }
): BatchChip {
  switch (item.bill_status) {
    case 'discarded':
    case 'confirmed':
    case 'duplicate':
      return item.bill_status;
    case 'draft':
      if (item.possible_duplicate) return 'possibleDuplicate';
      if (opts.viewed) return 'viewed';
      break;
    case 'failed':
    case null:
    case undefined:
      break;
  }
  if (item.status === 'queued' && opts.waiting) return 'waiting';
  return item.status;
}
