import { act } from '@testing-library/react';
import { focusManager, QueryClient } from '@tanstack/react-query';

/** As in production (`src/main.tsx`): the cache is fresh for 5 minutes,
 *  so a refetch proves `ALWAYS_FROM_SERVER`, not a stale cache. */
export const freshQueryClient = (): QueryClient =>
  new QueryClient({
    defaultOptions: { queries: { retry: false, staleTime: 5 * 60 * 1000 } },
  });

/** The user leaves the tab and comes back. */
export function refocus(): void {
  act(() => {
    focusManager.setFocused(false);
    focusManager.setFocused(true);
  });
}

/** Back to the browser's own focus state; call in `afterEach`. */
export function resetFocus(): void {
  focusManager.setFocused();
}
