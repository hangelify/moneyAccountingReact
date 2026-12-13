import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { draftKey, readDraft, removeDraft, writeDraft } from './manualDraft';
import { emptyRow, type ManualRow } from './manualRow';

const row: ManualRow = {
  bill_date: '2026-12-13',
  amount: 4.5,
  category: { category: { id: 'c1', name: 'Food' }, sub_category: null },
  note: 'latte',
  market: { id: null, name: 'Kiosk' },
  currency: null,
  parts: [],
};
const sent = {
  client_batch_id: 'k1',
  rows: [{ bill_date: '2026-12-13', amount: 4.5, category_id: 'c1' }],
};

describe('manualDraft', () => {
  beforeEach(() => {
    localStorage.clear();
  });
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('keys by user and household', () => {
    expect(draftKey('u1', 'hh-1')).toBe('quickExpenses:u1:hh-1');
  });

  it('round-trips a draft with pending and sent', () => {
    writeDraft('u1', 'hh-1', {
      client_batch_id: 'k1',
      rows: [row],
      pending: true,
      sent,
    });
    expect(readDraft('u1', 'hh-1')).toMatchObject({
      version: 1,
      client_batch_id: 'k1',
      rows: [row],
      pending: true,
      sent,
    });
  });

  it("other user's key is not read", () => {
    writeDraft('u1', 'hh-1', { client_batch_id: 'k1', rows: [row] });
    expect(readDraft('u2', 'hh-1')).toBeNull();
    expect(readDraft('u1', 'hh-2')).toBeNull();
  });

  it('unknown version is discarded', () => {
    localStorage.setItem(
      draftKey('u1', 'hh-1'),
      JSON.stringify({
        version: 2,
        client_batch_id: 'k1',
        rows: [row],
        savedAt: '',
      })
    );
    expect(readDraft('u1', 'hh-1')).toBeNull();
    expect(localStorage.getItem(draftKey('u1', 'hh-1'))).toBeNull();
  });

  it('corrupt JSON or a bad row shape is discarded and never throws', () => {
    localStorage.setItem(draftKey('u1', 'hh-1'), '{oops');
    expect(readDraft('u1', 'hh-1')).toBeNull();
    localStorage.setItem(
      draftKey('u1', 'hh-1'),
      JSON.stringify({
        version: 1,
        client_batch_id: 'k1',
        rows: [{ amount: 'x' }],
        savedAt: '',
      })
    );
    expect(readDraft('u1', 'hh-1')).toBeNull();
  });

  it('one empty row removes the key', () => {
    writeDraft('u1', 'hh-1', { client_batch_id: 'k1', rows: [row] });
    writeDraft('u1', 'hh-1', { client_batch_id: 'k1', rows: [emptyRow()] });
    expect(localStorage.getItem(draftKey('u1', 'hh-1'))).toBeNull();
  });

  it('removeDraft deletes the key', () => {
    writeDraft('u1', 'hh-1', { client_batch_id: 'k1', rows: [row] });
    removeDraft('u1', 'hh-1');
    expect(readDraft('u1', 'hh-1')).toBeNull();
  });

  it('a throwing localStorage (private mode) is ignored', () => {
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('quota');
    });
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
      throw new Error('denied');
    });
    expect(() =>
      writeDraft('u1', 'hh-1', { client_batch_id: 'k1', rows: [row] })
    ).not.toThrow();
    expect(readDraft('u1', 'hh-1')).toBeNull();
  });
  it('reads a draft from before parts and groups as rows without parts', () => {
    const { parts: _parts, ...old } = row;
    localStorage.setItem(
      draftKey('u1', 'hh-1'),
      JSON.stringify({
        version: 1,
        client_batch_id: 'k1',
        rows: [old],
        savedAt: '2026-12-13T10:00:00.000Z',
        pending: true,
        sent,
      })
    );
    expect(readDraft('u1', 'hh-1')).toMatchObject({
      rows: [{ ...row, parts: [] }],
      pending: true,
      sent,
    });
  });

  it('round-trips a split row with a group part', () => {
    const split: ManualRow = {
      ...row,
      amount: 10,
      category: { category: null, sub_category: null },
      parts: [
        {
          category: {
            group: { id: 'g1', name: 'Groceries' },
            category: null,
            sub_category: null,
          },
          amount: 4,
          note: 'x',
        },
        { category: row.category, amount: 6, note: '' },
      ],
    };
    writeDraft('u1', 'hh-1', { client_batch_id: 'k1', rows: [split] });
    expect(readDraft('u1', 'hh-1')?.rows).toEqual([split]);
  });
});
