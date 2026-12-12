import { describe, expect, it } from 'vitest';
import { ApiError } from '@/auth/apiError';
import { readLimitConflicts, readSaveConflict } from './limitConflicts';

const LIMIT = {
  id: 'l1',
  amount: 100,
  currency: 'EUR',
  period_type: 'MONTHLY',
  effective_to: null,
  target: { type: 'category', id: 'c1', name: 'Bread' },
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
    [
      'an entry without a target',
      409,
      { reason: REASON, conflicts: [{ ...LIMIT, target: undefined }] },
    ],
    [
      'an unknown target type',
      409,
      {
        reason: REASON,
        conflicts: [{ ...LIMIT, target: { ...LIMIT.target, type: 'shop' } }],
      },
    ],
    [
      'a wrong end date',
      409,
      { reason: REASON, conflicts: [{ ...LIMIT, effective_to: 5 }] },
    ],
    ['no body', 409, undefined],
  ])('answers null for %s', (_what, status, body) => {
    expect(readLimitConflicts(new ApiError(status, body))).toBeNull();
  });

  it('answers null for another error', () => {
    expect(readLimitConflicts(new Error('offline'))).toBeNull();
  });
});

const GROUP_LIMIT = {
  ...LIMIT,
  id: 'g1',
  effective_to: '2027-01-01',
  target: { type: 'group', id: 'gr1', name: 'Food' },
};

describe('readSaveConflict', () => {
  it('reads the list of a save conflict', () => {
    expect(
      readSaveConflict(
        new ApiError(409, {
          reason: 'group_has_category_limits',
          conflicts: [LIMIT],
        })
      )
    ).toEqual({
      kind: 'rule',
      reason: 'group_has_category_limits',
      limits: [LIMIT],
    });
    expect(
      readSaveConflict(
        new ApiError(409, {
          reason: 'category_in_limited_group',
          conflicts: [GROUP_LIMIT],
        })
      )
    ).toEqual({
      kind: 'rule',
      reason: 'category_in_limited_group',
      limits: [GROUP_LIMIT],
    });
  });

  it.each([
    ['an empty list', []],
    ['no list', undefined],
    ['a malformed entry', [LIMIT, { ...LIMIT, id: 7 }]],
  ])('keeps the reason when the list is unreadable: %s', (_what, conflicts) => {
    expect(
      readSaveConflict(
        new ApiError(409, { reason: 'group_has_category_limits', conflicts })
      )
    ).toEqual({
      kind: 'rule',
      reason: 'group_has_category_limits',
      limits: null,
    });
  });

  it('reads a plain 409 as an existing limit', () => {
    expect(readSaveConflict(new ApiError(409, {}))).toEqual({ kind: 'exists' });
    expect(
      readSaveConflict(
        new ApiError(409, {
          reason: 'move_conflicts_with_group_limit',
          conflicts: [LIMIT],
        })
      )
    ).toEqual({ kind: 'exists' });
  });

  it('answers null for another status', () => {
    expect(readSaveConflict(new ApiError(400, {}))).toBeNull();
    expect(readSaveConflict(new ApiError(404, {}))).toBeNull();
  });
});
