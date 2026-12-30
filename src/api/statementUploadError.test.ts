import { describe, expect, it } from 'vitest';
import { ApiError } from '@/auth/apiError';
import { toStatementUploadFailure } from './statementUploadError';

function apiError(
  status: number | undefined,
  body: unknown = {},
  extra: { headers?: Record<string, string>; code?: string } = {}
): ApiError {
  return new ApiError(status, body, extra.headers, 'boom', {
    code: extra.code,
  });
}

const repeated = (rest: object): object => ({
  reason: 'file_already_imported',
  ...rest,
});

describe('toStatementUploadFailure', () => {
  it.each([
    [
      'aborted',
      apiError(undefined, null, { code: 'ERR_CANCELED' }),
      'cancelled',
    ],
    ['403', apiError(403), 'forbidden'],
    [
      '409 not_pending',
      apiError(409, { reason: 'not_pending', status: 'cancelled' }),
      'import_cancelled',
    ],
    [
      '409 without an import',
      apiError(409, repeated({ status: 'pending' })),
      'failed',
    ],
    [
      '409 with an unexpected status',
      apiError(409, repeated({ import_id: 'i1', status: 'failed' })),
      'failed',
    ],
    ['409 with another reason', apiError(409, { reason: 'other' }), 'failed'],
    ['413', apiError(413), 'too_large'],
    [
      '422 unsupported_file',
      apiError(422, { reason: 'unsupported_file' }),
      'unsupported_file',
    ],
    [
      '422 parse_failed',
      apiError(422, { reason: 'parse_failed' }),
      'parse_failed',
    ],
    ['422 with another reason', apiError(422, { reason: 'other' }), 'failed'],
    ['503 without a reason', apiError(503, null), 'failed'],
    ['no response', apiError(undefined, null), 'connection'],
    [
      'timeout',
      apiError(undefined, null, { code: 'ECONNABORTED' }),
      'connection',
    ],
    ['400', apiError(400), 'failed'],
    ['401', apiError(401), 'failed'],
    ['500 with a text body', apiError(500, 'oops'), 'failed'],
    ['not an API error', new Error('x'), 'failed'],
  ])('%s', (_name, err, kind) => {
    expect(toStatementUploadFailure(err)).toEqual({ kind });
  });

  it.each(['processing', 'pending', 'confirmed'])(
    'a repeated file in status %s keeps the earlier import',
    (status) => {
      const err = apiError(409, repeated({ import_id: 'i1', status }));
      expect(toStatementUploadFailure(err)).toEqual({
        kind: 'already_imported',
        importId: 'i1',
        status,
      });
    }
  );

  it.each([
    [apiError(429), 'rate_limited', 60],
    [
      apiError(429, {}, { headers: { 'retry-after': '12' } }),
      'rate_limited',
      12,
    ],
    [apiError(503, { reason: 'busy' }), 'busy', 5],
    [
      apiError(503, { reason: 'busy' }, { headers: { 'retry-after': '7' } }),
      'busy',
      7,
    ],
  ])('%o is %s for %i s', (err, kind, retryAfterSec) => {
    expect(toStatementUploadFailure(err)).toEqual({ kind, retryAfterSec });
  });
});
