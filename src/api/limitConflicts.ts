import { ApiError } from '@/auth/apiError';
import { LIMIT_PERIOD_TYPES } from '@/lib/limitPeriods';
import type { SpendingLimit } from '@/types/categoryLimits';

export type LimitConflict = Pick<
  SpendingLimit,
  'id' | 'amount' | 'currency' | 'period_type'
>;

function toConflict(raw: unknown): LimitConflict | null {
  if (typeof raw !== 'object' || raw === null) return null;
  const { id, amount, currency, period_type } = raw as Record<string, unknown>;
  const period = LIMIT_PERIOD_TYPES.find((p) => p === period_type);
  if (
    typeof id !== 'string' ||
    typeof amount !== 'number' ||
    typeof currency !== 'string' ||
    period === undefined
  ) {
    return null;
  }
  return { id, amount, currency, period_type: period };
}

/** The limits in the way of a category that joins a group with a limit, oldest
 *  first: the last one is in force. Null for any other error, and when a limit
 *  can't be read: the user must not agree to what isn't shown. */
export function readLimitConflicts(err: unknown): LimitConflict[] | null {
  if (!(err instanceof ApiError) || err.status !== 409) return null;
  if (typeof err.body !== 'object' || err.body === null) return null;
  const { reason, conflicts } = err.body as Record<string, unknown>;
  if (reason !== 'move_conflicts_with_group_limit') return null;
  if (!Array.isArray(conflicts) || conflicts.length === 0) return null;
  const limits = conflicts
    .map(toConflict)
    .filter((c): c is LimitConflict => c !== null);
  return limits.length === conflicts.length ? limits : null;
}

export type LimitSaveConflict =
  | 'exists'
  | 'group_has_category_limits'
  | 'category_in_limited_group';

/** Why saving a limit was refused with 409; null for any other error. A 409
 *  without a known reason means the target already has a limit. */
export function readSaveConflict(err: unknown): LimitSaveConflict | null {
  if (!(err instanceof ApiError) || err.status !== 409) return null;
  const reason =
    typeof err.body === 'object' && err.body !== null
      ? (err.body as Record<string, unknown>).reason
      : undefined;
  return reason === 'group_has_category_limits' ||
    reason === 'category_in_limited_group'
    ? reason
    : 'exists';
}
