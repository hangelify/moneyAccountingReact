import {
  useCallback,
  useEffect,
  useMemo,
  useState,
  type RefObject,
} from 'react';
import { ApiError } from '@/auth/apiError';
import { isSessionOver, refreshAccessToken } from '@/auth/apiClient';
import { authApi } from '@/api/auth';
import type { UserProfileDto } from '@/types/auth';

export interface StartupRetry {
  /** When the next attempt starts (ms since epoch); null while one runs. */
  retryAt: number | null;
  retryNow: () => void;
}

interface Session {
  user: UserProfileDto | null | undefined;
  /** The latest user, for async continuations. */
  userRef: RefObject<UserProfileDto | null | undefined>;
  setUser: (next: UserProfileDto | null) => void;
}

interface Failure {
  attempt: number;
  retryAt: number | null;
}

const RETRY_DELAYS_SEC = [5, 10, 20] as const;
const MAX_RETRY_DELAY_SEC = 30;

function retryDelaySec(error: unknown, attempt: number): number {
  if (error instanceof ApiError) {
    const fromHeader = error.retryAfterSeconds();
    if (fromHeader !== null) return fromHeader;
    if (error.status === 429) return MAX_RETRY_DELAY_SEC;
  }
  return RETRY_DELAYS_SEC[attempt] ?? MAX_RETRY_DELAY_SEC;
}

/**
 * Restores the session at startup: the refresh cookie is HttpOnly, so always
 * try it. Only a 401 from the refresh means there is no session; after any
 * other failure the user stays `undefined` and the attempt is repeated.
 * Returns the state of those repeats, null when there are none.
 *
 * In StrictMode both mounts share refreshAccessToken's in-flight promise;
 * whichever resolves first sets the user, unless a sign-in/out already
 * decided it.
 */
export function useSessionStartup({
  user,
  userRef,
  setUser,
}: Session): StartupRetry | null {
  const [failure, setFailure] = useState<Failure | null>(null);

  const run = useCallback(
    async (attempt: number): Promise<void> => {
      const decide = (next: UserProfileDto | null): void => {
        if (userRef.current === undefined) setUser(next);
      };
      const retryLater = (error: unknown): void => {
        const delayMs = retryDelaySec(error, attempt) * 1000;
        setFailure({ attempt, retryAt: Date.now() + delayMs });
      };

      try {
        await refreshAccessToken();
      } catch (error) {
        if (isSessionOver(error)) decide(null);
        else retryLater(error);
        return;
      }
      try {
        decide(await authApi.me());
      } catch (error) {
        // Not even a 401 decides here: when it means the end of the session,
        // the interceptor has already signed out.
        retryLater(error);
      }
    },
    [setUser, userRef]
  );

  useEffect(() => {
    void run(0);
  }, [run]);

  const pending = user === undefined ? failure : null;

  const retryNow = useCallback((): void => {
    if (pending?.retryAt == null) return;
    const attempt = pending.attempt + 1;
    setFailure({ attempt, retryAt: null });
    void run(attempt);
  }, [pending, run]);

  useEffect(() => {
    if (pending?.retryAt == null) return;
    const id = setTimeout(retryNow, pending.retryAt - Date.now());
    return () => clearTimeout(id);
  }, [pending, retryNow]);

  return useMemo(
    () => (pending ? { retryAt: pending.retryAt, retryNow } : null),
    [pending, retryNow]
  );
}
