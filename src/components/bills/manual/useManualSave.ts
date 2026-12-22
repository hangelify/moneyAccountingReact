import { useRef, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { manualBatchApi } from '@/api/manualBatch';
import { ApiError } from '@/auth/apiError';
import { tokenStorage } from '@/auth/tokenStorage';
import { toast } from '@/components/ui/use-toast';
import type { ManualBatchRequest } from '@/types/manualBatch';
import { removeDraft, writeDraft } from './manualDraft';
import { mapServerErrors, type MappedErrors } from './manualErrors';
import { focusError, partPath, rowPath } from './manualFocus';
import { newManualForm, type ManualPartField } from './manualRow';
import type { ManualFormState } from './useManualForm';

type SaveOutcome =
  | { kind: 'saved'; count: number }
  | { kind: 'rejected'; errors: MappedErrors }
  | { kind: 'unconfirmed' }
  | { kind: 'sessionEnded' }
  | { kind: 'forbidden'; error: ApiError }
  | { kind: 'retryLater'; seconds: number | null }
  | { kind: 'failed'; message: string | null };

// No reply (network, timeout) or a 5xx: the batch may have been saved.
function classify(err: unknown): SaveOutcome {
  if (
    !(err instanceof ApiError) ||
    err.status === undefined ||
    err.status >= 500
  )
    return { kind: 'unconfirmed' };
  if (err.status === 400)
    return { kind: 'rejected', errors: mapServerErrors(err) };
  if (err.status === 401)
    return tokenStorage.getAccessToken()
      ? { kind: 'failed', message: null }
      : { kind: 'sessionEnded' };
  if (err.status === 403) return { kind: 'forbidden', error: err };
  if (err.status === 429)
    return { kind: 'retryLater', seconds: err.retryAfterSeconds() };
  return { kind: 'failed', message: err.messages[0] ?? null };
}

async function sendBatch(
  hid: string,
  request: ManualBatchRequest
): Promise<SaveOutcome> {
  try {
    const { data } = await manualBatchApi.create(hid, request);
    return { kind: 'saved', count: data.bills.length };
  } catch (err) {
    return classify(err);
  }
}

export interface SaveCallbacks {
  hid: string;
  userId: string;
  onSaved: () => void;
  onSessionEnded: () => void;
  onForbidden: (err: unknown) => void;
}

export interface SaveFlow {
  /** What was sent while the save is unconfirmed; rows stay locked. */
  pending: ManualBatchRequest | null;
  sending: boolean;
  /** Errors the server gave for the batch, not for a row. */
  formErrors: string[];
  send: (request: ManualBatchRequest) => Promise<void>;
}

const LISTS = (hid: string): string[][] => [
  ['households', hid, 'bills'],
  ['households', hid, 'dashboard'],
  ['households', hid, 'markets'],
  ['households', hid, 'categories', 'recent'],
];

// Marks the refused rows, then focuses the first once they are enabled.
function showRejected(
  { form }: Pick<ManualFormState, 'form'>,
  errors: MappedErrors
): void {
  for (const e of errors.rows) {
    const path =
      e.part === undefined
        ? rowPath(e.index, e.field)
        : partPath(e.index, e.part, e.field as ManualPartField);
    form.setError(path, { type: 'server', message: e.message });
  }
  const first = errors.rows[0];
  if (first) setTimeout(() => focusError(first), 0);
}

// The server replays a known key before it checks rows, so a 400 proves the
// key unused; a 401, 403, 429 or other refusal says nothing about an earlier
// send.

// Locks the key before the request leaves: a reload, a close or a budget
// switch while it is out must not reopen the rows under the same key.
function lockKey(
  state: ManualFormState,
  cb: Pick<SaveCallbacks, 'userId' | 'hid'>,
  request: ManualBatchRequest
): void {
  state.pendingRef.current = request;
  writeDraft(cb.userId, cb.hid, {
    ...state.form.getValues(),
    pending: true,
    sent: request,
  });
}

const toastError = (title: string): void => {
  toast({ variant: 'destructive', title });
};

/** Sends a batch and handles the reply; an unconfirmed save locks the rows. */
export function useManualSave(
  state: ManualFormState,
  cb: SaveCallbacks
): SaveFlow {
  const { t } = useTranslation(['bills', 'errors']);
  const queryClient = useQueryClient();
  const [pending, setPendingState] = useState(state.pendingRef.current);
  const [sending, setSending] = useState(false);
  const [formErrors, setFormErrors] = useState<string[]>([]);
  const busy = useRef(false);

  const setPending = (request: ManualBatchRequest | null): void => {
    state.pendingRef.current = request;
    setPendingState(request);
    writeDraft(cb.userId, cb.hid, {
      ...state.form.getValues(),
      ...(request ? { pending: true, sent: request } : {}),
    });
  };

  const done = (): void => {
    state.pendingRef.current = null;
    setPendingState(null);
    state.form.reset(newManualForm());
    removeDraft(cb.userId, cb.hid);
    for (const queryKey of LISTS(cb.hid))
      void queryClient.invalidateQueries({ queryKey });
  };

  const apply = (
    outcome: SaveOutcome,
    request: ManualBatchRequest,
    wasPending: boolean
  ): void => {
    if (outcome.kind === 'unconfirmed') {
      setPending(request);
      return;
    }
    if (outcome.kind === 'saved') {
      done();
      toast({ title: t('manual.saved', { count: outcome.count }) });
      cb.onSaved();
      return;
    }
    setPending(outcome.kind === 'rejected' || !wasPending ? null : request);
    switch (outcome.kind) {
      case 'rejected':
        setFormErrors(outcome.errors.form);
        showRejected(state, outcome.errors);
        break;
      case 'sessionEnded':
        cb.onSessionEnded();
        break;
      case 'forbidden':
        cb.onForbidden(outcome.error);
        break;
      case 'retryLater':
        toastError(
          outcome.seconds === null
            ? t('manual.retryLaterSoon')
            : t('manual.retryLater', { seconds: outcome.seconds })
        );
        break;
      case 'failed':
        toastError(outcome.message ?? t('manual.saveFailed'));
    }
  };

  const send = async (request: ManualBatchRequest): Promise<void> => {
    if (busy.current) return;
    busy.current = true;
    setSending(true);
    setFormErrors([]);
    const wasPending = state.pendingRef.current !== null;
    lockKey(state, cb, request);
    try {
      apply(await sendBatch(cb.hid, request), request, wasPending);
    } finally {
      busy.current = false;
      setSending(false);
    }
  };

  return { pending, sending, formErrors, send };
}
