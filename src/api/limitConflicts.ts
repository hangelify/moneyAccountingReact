import { ApiError } from '@/auth/apiError';
import { LIMIT_PERIOD_TYPES } from '@/lib/limitPeriods';
import type { LimitTarget, SpendingLimit } from '@/types/categoryLimits';

/** A limit in the way of a write, as the server lists it in `conflicts`. */
export interface LimitConflict extends Pick<
  SpendingLimit,
  'id' | 'amount' | 'currency' | 'period_type' | 'effective_to'
> {
  target: LimitTarget;
}

function toTarget(raw: unknown): LimitTarget | null {
  if (typeof raw !== 'object' || raw === null) return null;
  const { type, id, name } = raw as Record<string, unknown>;
  if (type !== 'category' && type !== 'group') return null;
  if (typeof id !== 'string' || typeof name !== 'string') return null;
  return { type, id, name };
}

function toConflict(raw: unknown): LimitConflict | null {
  if (typeof raw !== 'object' || raw === null) return null;
  const { id, amount, currency, period_type, effective_to, target } =
    raw as Record<string, unknown>;
  const period = LIMIT_PERIOD_TYPES.find((p) => p === period_type);
  const to = toTarget(target);
  if (
    typeof id !== 'string' ||
    typeof amount !== 'number' ||
    typeof currency !== 'string' ||
    period === undefined ||
    (effective_to !== null && typeof effective_to !== 'string') ||
    to === null
  ) {
    return null;
  }
  return {
    id,
    amount,
    currency,
    period_type: period,
    effective_to,
    target: to,
  };
}

/** Every limit of `conflicts`; null when the list is empty or one of them
 *  can't be read: the user must not agree to what isn't shown. */
function readList(conflicts: unknown): LimitConflict[] | null {
  if (!Array.isArray(conflicts) || conflicts.length === 0) return null;
  const limits = conflicts
    .map(toConflict)
    .filter((c): c is LimitConflict => c !== null);
  return limits.length === conflicts.length ? limits : null;
}

/** `reason` and `conflicts` of a 409; null for any other error. */
function read409(err: unknown): { reason: unknown; conflicts: unknown } | null {
  if (!(err instanceof ApiError) || err.status !== 409) return null;
  if (typeof err.body !== 'object' || err.body === null) {
    return { reason: undefined, conflicts: undefined };
  }
  const { reason, conflicts } = err.body as Record<string, unknown>;
  return { reason, conflicts };
}

/** The limits in the way of a category that joins a group with a limit, oldest
 *  first: the last one is in force. Null for any other error, and when a limit
 *  can't be read. */
export function readLimitConflicts(err: unknown): LimitConflict[] | null {
  const body = read409(err);
  if (body?.reason !== 'move_conflicts_with_group_limit') return null;
  return readList(body.conflicts);
}

/** The rule "a limit on a group or on its categories" refused a save. */
export type RuleReason =
  | 'group_has_category_limits'
  | 'category_in_limited_group';

export type LimitSaveConflict =
  | { kind: 'exists' }
  /** `limits` is null when the list can't be read. */
  | { kind: 'rule'; reason: RuleReason; limits: LimitConflict[] | null };

/** Why saving a limit was refused with 409; null for any other error. A 409
 *  without a known reason means the target already has a limit. */
export function readSaveConflict(err: unknown): LimitSaveConflict | null {
  const body = read409(err);
  if (body === null) return null;
  const { reason, conflicts } = body;
  if (
    reason === 'group_has_category_limits' ||
    reason === 'category_in_limited_group'
  ) {
    return { kind: 'rule', reason, limits: readList(conflicts) };
  }
  return { kind: 'exists' };
}
