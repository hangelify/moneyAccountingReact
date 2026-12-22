import { ApiError } from './apiError';
import { householdErrorReason } from './householdErrorReason';

const GONE_REASONS = [
  'not_found',
  'revoked',
  'expired',
  'already_accepted',
  'household_deleted',
] as const;

export type InviteErrorReason =
  | (typeof GONE_REASONS)[number]
  | 'wrong_email'
  | 'email_not_verified'
  | 'already_member'
  | 'household_limit';

function bodyField(err: ApiError, field: string): unknown {
  return typeof err.body === 'object' && err.body !== null
    ? (err.body as Record<string, unknown>)[field]
    : undefined;
}

/** Why POST /households/invites/accept failed, or null when it is not one of the known refusals. */
export function inviteErrorReason(err: unknown): InviteErrorReason | null {
  if (!(err instanceof ApiError)) return null;
  // The token failed validation: the link was cut or mistyped.
  if (err.status === 400) return 'not_found';
  if (err.status === 410) {
    const reason = bodyField(err, 'reason');
    return (GONE_REASONS as readonly unknown[]).includes(reason)
      ? (reason as InviteErrorReason)
      : null;
  }
  if (err.status === 403) {
    return bodyField(err, 'error') === 'email_not_verified'
      ? 'email_not_verified'
      : 'wrong_email';
  }
  const reason = householdErrorReason(err);
  return reason === 'already_member' || reason === 'household_limit'
    ? reason
    : null;
}
