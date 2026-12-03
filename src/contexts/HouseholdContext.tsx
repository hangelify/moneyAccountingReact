/* eslint-disable react-refresh/only-export-components -- context, keys and hooks live next to the provider */
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import i18n from '@/i18n';
import { useAuth } from '@/contexts/AuthContext';
import { toast } from '@/components/ui/use-toast';
import { ApiError } from '@/auth/apiError';
import { isHouseholdForbidden } from '@/auth/isHouseholdForbidden';
import { householdsApi } from '@/api/households';
import {
  pickActiveHousehold,
  readRememberedHouseholdId,
  writeRememberedHouseholdId,
} from '@/lib/pickActiveHousehold';
import type { Household } from '@/types/households';

export interface HouseholdContextValue {
  status: 'idle' | 'loading' | 'ready' | 'empty' | 'error';
  households: Household[];
  activeHousehold: Household | null;
  setActiveHouseholdId: (id: string) => void;
  /** Pass the 403 error when known so the central cache hook skips it. */
  handleForbidden: (err?: unknown) => Promise<void>;
  refetch: () => Promise<void>;
}

export const HouseholdContext = createContext<HouseholdContextValue | null>(
  null
);

export const HOUSEHOLDS_KEY = ['households'] as const;

/**
 * Query or mutation meta: it handles its own 403 (e.g. member, not owner, or
 * a bill batch that is simply dropped), so the access-lost flow is skipped.
 */
export const OWN_FORBIDDEN_META = { ownForbidden: true } as const;
const NO_HOUSEHOLDS: Household[] = [];

/** The hid in a `/households/<hid>/…` 403, else null. */
function forbiddenHouseholdId(err: unknown): string | null {
  if (!(err instanceof ApiError)) return null;
  return /^\/households\/([^/?]+)/.exec(err.url)?.[1] ?? null;
}

export function HouseholdProvider({
  children,
}: {
  children: ReactNode;
}): React.JSX.Element {
  const { isAuthenticated } = useAuth();
  const queryClient = useQueryClient();
  const [rememberedId, setRememberedId] = useState<string | null>(
    readRememberedHouseholdId
  );

  const query = useQuery({
    queryKey: HOUSEHOLDS_KEY,
    queryFn: householdsApi.list,
    enabled: isAuthenticated,
  });

  const households = isAuthenticated
    ? (query.data ?? NO_HOUSEHOLDS)
    : NO_HOUSEHOLDS;
  const activeHousehold = useMemo(
    () => pickActiveHousehold(households, rememberedId),
    [households, rememberedId]
  );

  let status: HouseholdContextValue['status'];
  if (!isAuthenticated) status = 'idle';
  // Cached data wins: a failed background refetch keeps `data` and `isError`.
  else if (query.data === undefined)
    status = query.isError ? 'error' : 'loading';
  else status = households.length === 0 ? 'empty' : 'ready';

  // Budgets whose copy was announced, so a refetch does not toast again.
  const announcedCopies = useRef(new Set<string>());
  // The last resolved active id, for the 403 flow (set in the effect below).
  const lastActiveId = useRef<string | null>(null);

  // Write the resolved (re-validated) id back so a stale one is replaced. When
  // it resolved through `copied_from`, the remembered budget was deleted and
  // this is the user's copy of it: say so once.
  useEffect(() => {
    if (activeHousehold === null) return;
    lastActiveId.current = activeHousehold.id;
    writeRememberedHouseholdId(activeHousehold.id);
    if (
      rememberedId !== null &&
      activeHousehold.copied_from === rememberedId &&
      !announcedCopies.current.has(rememberedId)
    ) {
      announcedCopies.current.add(rememberedId);
      toast({
        title: i18n.t('households:copyActivated', {
          name: activeHousehold.name,
        }),
      });
    }
  }, [activeHousehold, rememberedId]);

  // Sign-out: forget the household. Only on a true -> false transition, since
  // `isAuthenticated` is also false while the session is still being restored.
  const wasAuthenticated = useRef(isAuthenticated);
  useEffect(() => {
    if (wasAuthenticated.current && !isAuthenticated) {
      writeRememberedHouseholdId(null);
      setRememberedId(null);
      queryClient.removeQueries({ queryKey: HOUSEHOLDS_KEY });
    }
    wasAuthenticated.current = isAuthenticated;
  }, [isAuthenticated, queryClient]);

  const refetchList = query.refetch;
  const refetch = useCallback(async () => {
    await refetchList();
  }, [refetchList]);

  // Validates against the cache at call time, not the render-time list, so a
  // long-lived closure (e.g. a toast action after a create) still works.
  const setActiveHouseholdId = useCallback(
    (id: string) => {
      const latest = queryClient.getQueryData<Household[]>(HOUSEHOLDS_KEY);
      if (!latest?.some((h) => h.id === id)) return;
      setRememberedId(id);
      writeRememberedHouseholdId(id);
    },
    [queryClient]
  );

  // Parallel 403s share one refetch and one toast.
  const inFlight = useRef<Promise<void> | null>(null);
  const handled = useRef(new WeakSet());
  const handleForbidden = useCallback(
    (err?: unknown): Promise<void> => {
      if (typeof err === 'object' && err !== null) handled.current.add(err);
      inFlight.current ??= (async () => {
        // The budget the 403 is about: a late one may name a budget that a
        // copy already replaced, while the active id has moved to the copy.
        const source = forbiddenHouseholdId(err) ?? lastActiveId.current;
        try {
          const { data } = await refetchList();
          // A copy replaced it: resolve through it, its toast explains.
          if (
            source !== null &&
            data?.some((h) => h.copied_from === source) === true
          ) {
            setRememberedId(source);
            return;
          }
          toast({
            variant: 'destructive',
            title: i18n.t('households:accessLost'),
          });
        } finally {
          inFlight.current = null;
        }
      })();
      return inFlight.current;
    },
    [refetchList]
  );

  // Central 403 hook for every household query and mutation. The list query
  // itself is skipped: GET /households is not a household-scoped path.
  const handleForbiddenRef = useRef(handleForbidden);
  handleForbiddenRef.current = handleForbidden;
  useEffect(() => {
    const check = (error: unknown): void => {
      if (!isHouseholdForbidden(error)) return;
      if (handled.current.has(error as object)) return;
      void handleForbiddenRef.current(error);
    };
    const unsubQueries = queryClient.getQueryCache().subscribe((event) => {
      if (event.type !== 'updated' || event.action.type !== 'error') return;
      if (event.query.meta?.ownForbidden === true) return;
      const key = event.query.queryKey as readonly unknown[];
      if (key[0] === 'households' && key.length > 1) {
        check(event.action.error);
      }
    });
    const unsubMutations = queryClient.getMutationCache().subscribe((event) => {
      if (event.type === 'updated' && event.action.type === 'error') {
        if (event.mutation.options.meta?.ownForbidden === true) return;
        check(event.action.error);
      }
    });
    return () => {
      unsubQueries();
      unsubMutations();
    };
  }, [queryClient]);

  const value = useMemo<HouseholdContextValue>(
    () => ({
      status,
      households,
      activeHousehold,
      setActiveHouseholdId,
      handleForbidden,
      refetch,
    }),
    [
      status,
      households,
      activeHousehold,
      setActiveHouseholdId,
      handleForbidden,
      refetch,
    ]
  );

  return (
    <HouseholdContext.Provider value={value}>
      {children}
    </HouseholdContext.Provider>
  );
}

export function useHouseholds(): HouseholdContextValue {
  const ctx = useContext(HouseholdContext);
  if (!ctx) {
    throw new Error('useHouseholds must be used within a HouseholdProvider');
  }
  return ctx;
}

export function useActiveHouseholdId(): string | null {
  const { status, activeHousehold } = useHouseholds();
  return status === 'ready' ? (activeHousehold?.id ?? null) : null;
}
