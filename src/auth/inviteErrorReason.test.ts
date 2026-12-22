import { describe, it, expect } from 'vitest';
import { ApiError } from './apiError';
import { inviteErrorReason } from './inviteErrorReason';

describe('inviteErrorReason', () => {
  it.each([
    'not_found',
    'revoked',
    'expired',
    'already_accepted',
    'household_deleted',
  ] as const)('reads the 410 reason %s', (reason) => {
    expect(inviteErrorReason(new ApiError(410, { reason }))).toBe(reason);
  });

  it('reads a malformed token (400) as an invalid link', () => {
    expect(inviteErrorReason(new ApiError(400, { message: ['token'] }))).toBe(
      'not_found'
    );
  });

  it('ignores an unknown 410 reason', () => {
    expect(inviteErrorReason(new ApiError(410, { reason: 'x' }))).toBeNull();
  });

  it('tells an unverified email from a wrong one', () => {
    expect(
      inviteErrorReason(new ApiError(403, { error: 'email_not_verified' }))
    ).toBe('email_not_verified');
    expect(
      inviteErrorReason(new ApiError(403, { message: 'different email' }))
    ).toBe('wrong_email');
  });

  it.each(['already_member', 'household_limit'] as const)(
    'reads the 409 reason %s',
    (reason) => {
      expect(inviteErrorReason(new ApiError(409, { reason }))).toBe(reason);
    }
  );

  it('ignores other 409s, other statuses and non-ApiError', () => {
    expect(
      inviteErrorReason(new ApiError(409, { reason: 'last_household' }))
    ).toBeNull();
    expect(inviteErrorReason(new ApiError(500, {}))).toBeNull();
    expect(inviteErrorReason(new Error())).toBeNull();
  });
});
