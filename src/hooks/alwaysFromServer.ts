/** Query options for budget data another member may change at any time:
 *  ask the server on every mount and every return to the tab, even while
 *  the cache is fresh. The server is the source of truth (HAN-270). */
export const ALWAYS_FROM_SERVER = {
  refetchOnMount: 'always',
  refetchOnWindowFocus: 'always',
} as const;
