import { describe, expect, it } from 'vitest';
import type { BillBatchItem } from '@/types/bills';
import { batchItemChip, type BatchChip } from './batchItemChip';

const item = (extra: Partial<BillBatchItem> = {}): BillBatchItem => ({
  id: 'i0',
  position: 0,
  status: 'done',
  bill_id: 'b1',
  parse_error_code: null,
  parse_error_message: null,
  ...extra,
});

const none = { waiting: false, viewed: false };

describe('batchItemChip', () => {
  it.each<[string, Partial<BillBatchItem>, boolean, BatchChip]>([
    ['discarded', { bill_status: 'discarded' }, true, 'discarded'],
    ['confirmed', { bill_status: 'confirmed' }, false, 'confirmed'],
    ['duplicate', { bill_status: 'duplicate' }, false, 'duplicate'],
    [
      'possible duplicate draft',
      { bill_status: 'draft', possible_duplicate: true },
      false,
      'possibleDuplicate',
    ],
    ['viewed draft', { bill_status: 'draft' }, true, 'viewed'],
    ['unviewed draft', { bill_status: 'draft' }, false, 'done'],
    ['failed', { status: 'failed', bill_status: 'failed' }, false, 'failed'],
  ])('%s reads %s', (_name, extra, viewed, chip) => {
    expect(batchItemChip(item(extra), { waiting: false, viewed })).toBe(chip);
  });

  it('viewed but confirmed reads confirmed', () => {
    expect(
      batchItemChip(item({ bill_status: 'confirmed' }), {
        waiting: false,
        viewed: true,
      })
    ).toBe('confirmed');
  });

  it('possible duplicate beats viewed', () => {
    expect(
      batchItemChip(item({ bill_status: 'draft', possible_duplicate: true }), {
        waiting: false,
        viewed: true,
      })
    ).toBe('possibleDuplicate');
  });

  it('no bill_status falls back to done', () => {
    expect(batchItemChip(item(), { waiting: false, viewed: true })).toBe(
      'done'
    );
  });

  it('queued and waiting reads waiting', () => {
    expect(
      batchItemChip(item({ status: 'queued', bill_id: null }), {
        waiting: true,
        viewed: false,
      })
    ).toBe('waiting');
    expect(
      batchItemChip(item({ status: 'processing', bill_id: null }), none)
    ).toBe('processing');
  });
});
