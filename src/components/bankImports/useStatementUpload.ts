import { useEffect, useRef, useState } from 'react';
import { useMutation } from '@tanstack/react-query';
import { bankImportsApi } from '@/api/bankImports';
import {
  toStatementUploadFailure,
  type StatementUploadFailure,
} from '@/api/statementUploadError';
import { useCountdown } from '@/hooks/useCountdown';
import { validateStatementFile } from '@/lib/statementValidation';

type ProblemReason =
  | Exclude<StatementUploadFailure, { kind: 'cancelled' | 'forbidden' }>
  // too_large is shared by the check before sending and the server's answer.
  | { kind: 'unsupported_format' | 'empty_file' };

/** Why there is no import, and the budget the file was meant for. */
export type StatementProblem = ProblemReason & { hid: string };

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
  /** Of the active budget; a countdown holds in every budget. */
  problem: StatementProblem | null;
  secondsLeft: number;
}

const isCountdown = ({ kind }: StatementProblem): boolean =>
  kind === 'busy' || kind === 'rate_limited';

export function useStatementUpload(
  activeHid: string | null,
  onUploaded: (id: string, hid: string) => void
): StatementUpload {
  const { secondsLeft, start } = useCountdown();
  const [problem, setProblem] = useState<StatementProblem | null>(null);
  const current = useRef<AbortController | null>(null);

  // An upload must not outlive the dialog or the session that started it.
  useEffect(() => () => current.current?.abort(), []);

  // A 403 is explained by the central handler in HouseholdContext.
  const mutation = useMutation({
    // By default a request without a network waits for one, then goes out by
    // itself: the user must see the lost connection instead.
    networkMode: 'always',
    mutationFn: ({ hid, file, controller }: UploadVars) =>
      bankImportsApi.upload(hid, file, { signal: controller.signal }),
    onSuccess: ({ id }, { hid, controller }) => {
      if (!controller.signal.aborted) onUploaded(id, hid);
    },
    onError: (err, { hid, controller }) => {
      if (controller.signal.aborted) return;
      const failure = toStatementUploadFailure(err);
      if (failure.kind === 'cancelled' || failure.kind === 'forbidden') return;
      if (failure.kind === 'busy' || failure.kind === 'rate_limited') {
        start(failure.retryAfterSec);
      }
      setProblem({ ...failure, hid });
    },
  });

  const isShown =
    problem !== null &&
    (isCountdown(problem) ? secondsLeft > 0 : problem.hid === activeHid);

  return {
    upload: (hid, file) => {
      const kind = validateStatementFile(file);
      setProblem(kind && { kind, hid });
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
    reset: () =>
      setProblem((prev) => (prev && isCountdown(prev) ? prev : null)),
    isUploading: mutation.isPending,
    problem: isShown ? problem : null,
    secondsLeft,
  };
}
