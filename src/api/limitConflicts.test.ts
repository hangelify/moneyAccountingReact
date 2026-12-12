import { describe, expect, it } from 'vitest';
import { ApiError } from '@/auth/apiError';
import { readLimitConflicts, readSaveConflict } from './limitConflicts';

const LIMIT = {
  id: 'l1',
  amount: 100,
  currency: 'EUR',
  period_type: 'MONTHLY',
};
const REASON = 'move_conflicts_with_group_limit';

describe('readLimitConflicts', () => {
  it('reads the limits of a refused move', () => {
    const second = { ...LIMIT, id: 'l2', period_type: 'YEARLY' };
    const body = { reason: REASON, conflicts: [LIMIT, second] };
    expect(readLimitConflicts(new ApiError(409, body))).toEqual([
      LIMIT,
      second,
    ]);
  });

  it.each([
    ['another status', 400, { reason: REASON, conflicts: [LIMIT] }],
    ['another reason', 409, { reason: 'other', conflicts: [LIMIT] }],
    ['no conflicts', 409, { reason: REASON }],
    ['an empty list', 409, { reason: REASON, conflicts: [] }],
    [
      'an entry without an id',
      409,
      { reason: REASON, conflicts: [LIMIT, { ...LIMIT, id: undefined }] },
    ],
    [
      'an unknown period',
      409,
      { reason: REASON, conflicts: [{ ...LIMIT, period_type: 'DAILY' }] },
    ],
    ['no body', 409, undefined],
  ])('answers null for %s', (_what, status, body) => {
    expect(readLimitConflicts(new ApiError(status, body))).toBeNull();
  });

  it('answers null for another error', () => {
    expect(readLimitConflicts(new Error('offline'))).toBeNull();
  });
});

describe('readSaveConflict', () => {
  it('reads the reason of a save conflict', () => {
    expect(
      readSaveConflict(
        new ApiError(409, { reason: 'group_has_category_limits' })
      )
    ).toBe('group_has_category_limits');
    expect(
      readSaveConflict(
        new ApiError(409, { reason: 'category_in_limited_group' })
      )
    ).toBe('category_in_limited_group');
    expect(readSaveConflict(new ApiError(409, {}))).toBe('exists');
    expect(readSaveConflict(new ApiError(404, {}))).toBeNull();
  });
});
