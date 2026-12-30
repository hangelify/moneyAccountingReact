import { useEffect, useRef, useState } from 'react';
import { useMutation } from '@tanstack/react-query';
import { bankImportsApi } from '@/api/bankImports';
import {
  toStatementUploadFailure,
  type StatementUploadFailure,
} from '@/api/statementUploadError';
import { useCountdown } from '@/hooks/useCountdown';
import { validateStatementFile } from '@/lib/statementValidation';

export type StatementProblem =
  | Exclude<StatementUploadFailure, { kind: 'cancelled' | 'forbidden' }>
  // too_large is shared by the check before sending and the server's answer.
  | { kind: 'unsupported_format' | 'empty_file' };

interface UploadVars {
  hid: string;
  file: File;
  /** Per request, so a late reply can tell it was aborted. */
  controller: AbortController;
}

interface StatementUpload {
  upload: (hid: string, file: File) => void;
  /** Stops waiting; the server may still save the statement. */
  cancel: () => void;
  /** Forgets the problem, but not a countdown. */
  reset: () => void;
  isUploading: boolean;
  problem: StatementProblem | null;
  secondsLeft: number;
}

const isCountdown = (problem: StatementProblem | null): boolean =>
  problem?.kind === 'busy' || problem?.kind === 'rate_limited';

export function useStatementUpload(
  onUploaded: (id: string, hid: string) => void
): StatementUpload {
  const { secondsLeft, start } = useCountdown();
  const [problem, setProblem] = useState<StatementProblem | null>(null);
  const current = useRef<AbortController | null>(null);

  // An upload must not outlive the dialog or the session that started it.
  useEffect(() => () => current.current?.abort(), []);

  // A 403 is explained by the central handler in HouseholdContext.
  const mutation = useMutation({
    mutationFn: ({ hid, file, controller }: UploadVars) =>
      bankImportsApi.upload(hid, file, { signal: controller.signal }),
    onSuccess: ({ id }, { hid, controller }) => {
      if (!controller.signal.aborted) onUploaded(id, hid);
    },
    onError: (err, { controller }) => {
      if (controller.signal.aborted) return;
      const failure = toStatementUploadFailure(err);
      if (failure.kind === 'cancelled' || failure.kind === 'forbidden') return;
      if (failure.kind === 'busy' || failure.kind === 'rate_limited') {
        start(failure.retryAfterSec);
      }
      setProblem(failure);
    },
  });

  return {
    upload: (hid, file) => {
      const kind = validateStatementFile(file);
      setProblem(kind && { kind });
      if (kind !== null) return;
      const controller = new AbortController();
      current.current = controller;
      mutation.mutate({ hid, file, controller });
    },
    cancel: () => {
      current.current?.abort();
      // At once, even if the request is waiting for a token refresh.
      mutation.reset();
    },
    reset: () => setProblem((prev) => (isCountdown(prev) ? prev : null)),
    isUploading: mutation.isPending,
    problem: isCountdown(problem) && secondsLeft <= 0 ? null : problem,
    secondsLeft,
  };
}
