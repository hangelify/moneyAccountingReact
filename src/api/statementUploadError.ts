import { ApiError } from '@/auth/apiError';
import { isCancel, retryAfterSec } from './retryAfter';

const REPEATED_FILE_STATUSES = ['processing', 'pending', 'confirmed'] as const;
type RepeatedFileStatus = (typeof REPEATED_FILE_STATUSES)[number];

export type StatementUploadFailure =
  | { kind: 'cancelled' }
  | { kind: 'forbidden' }
  | {
      kind:
        | 'import_cancelled'
        | 'unsupported_file'
        | 'parse_failed'
        | 'too_large'
        | 'connection'
        | 'failed';
    }
  | { kind: 'already_imported'; importId: string; status: RepeatedFileStatus }
  | { kind: 'busy' | 'rate_limited'; retryAfterSec: number };

// The server sends Retry-After, but CORS does not expose the header.
const BUSY_RETRY_AFTER_SEC = 5;
/** The server's rate limit window. */
const RATE_LIMIT_RETRY_AFTER_SEC = 60;

function conflictFailure(
  body: Record<string, unknown>
): StatementUploadFailure {
  if (body.reason === 'not_pending') return { kind: 'import_cancelled' };
  const status = REPEATED_FILE_STATUSES.find((s) => s === body.status);
  if (
    body.reason === 'file_already_imported' &&
    typeof body.import_id === 'string' &&
    status !== undefined
  ) {
    return { kind: 'already_imported', importId: body.import_id, status };
  }
  return { kind: 'failed' };
}

export function toStatementUploadFailure(err: unknown): StatementUploadFailure {
  if (isCancel(err)) return { kind: 'cancelled' };
  if (!(err instanceof ApiError)) return { kind: 'failed' };

  const body: Record<string, unknown> =
    typeof err.body === 'object' && err.body !== null ? { ...err.body } : {};
  const { reason } = body;

  switch (err.status) {
    // No answer or a timeout: the server may still have saved the statement.
    case undefined:
      return { kind: 'connection' };
    case 403:
      return { kind: 'forbidden' };
    case 409:
      return conflictFailure(body);
    case 413:
      return { kind: 'too_large' };
    case 422:
      return reason === 'unsupported_file' || reason === 'parse_failed'
        ? { kind: reason }
        : { kind: 'failed' };
    case 429:
      return {
        kind: 'rate_limited',
        retryAfterSec: retryAfterSec(
          err,
          err.message,
          RATE_LIMIT_RETRY_AFTER_SEC
        ),
      };
    case 503:
      return reason === 'busy'
        ? {
            kind: 'busy',
            retryAfterSec: retryAfterSec(
              err,
              err.message,
              BUSY_RETRY_AFTER_SEC
            ),
          }
        : { kind: 'failed' };
    default:
      return { kind: 'failed' };
  }
}
