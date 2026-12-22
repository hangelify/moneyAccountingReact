import { describe, expect, it } from 'vitest';
import type { FieldErrors } from 'react-hook-form';
import { firstError, partFieldId, partPath } from './manualFocus';
import type { ManualForm } from './manualRow';

const err = { message: 'x', type: 'custom' };

describe('manualFocus', () => {
  it('names part paths and ids', () => {
    expect(partPath(2, 1, 'amount')).toBe('rows.2.parts.1.amount');
    expect(partFieldId(2, 1, 'category')).toBe('manual-2-p1-category');
  });

  it("finds a part's error after the row target and before the note", () => {
    const errors = {
      rows: [undefined, { note: err, parts: [undefined, { amount: err }] }],
    } as unknown as FieldErrors<ManualForm>;
    expect(firstError(errors, 2)).toEqual({
      index: 1,
      part: 1,
      field: 'amount',
    });
  });

  it('a sum error points at the parts', () => {
    const errors = {
      rows: [{ note: err, parts: { root: err } }],
    } as unknown as FieldErrors<ManualForm>;
    expect(firstError(errors, 1)).toEqual({ index: 0, field: 'parts' });
  });
});
