import {
  useMutation,
  useQuery,
  useQueryClient,
  type QueryClient,
  type UseMutationResult,
  type UseQueryResult,
} from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { categoryLimitsApi } from '@/api/categoryLimits';
import { ApiError } from '@/auth/apiError';
import { isHouseholdForbidden } from '@/auth/isHouseholdForbidden';
import { toast } from '@/components/ui/use-toast';
import { formatAmount } from '@/lib/format';
import { targetKey, targetOf } from '@/lib/limitTarget';
import type {
  CategoryLimit,
  GroupLimit,
  LimitTarget,
  SpendingLimit,
  UpdateCategoryLimitRequest,
} from '@/types/categoryLimits';
import type { CarryOverRequest, LimitReportLimit } from '@/types/limitReport';
import { ALWAYS_FROM_SERVER } from './alwaysFromServer';
import { limitReportKey } from './useLimitReport';

/** Cache key of a household's limits (the report has its own key). */
export const categoryLimitsKey = (hid: string) =>
  ['households', hid, 'category-limits'] as const;

/** Cache key of every limit version; under the limits key, so a refresh
 *  of the limits covers it too. */
export const categoryLimitHistoryKey = (hid: string) =>
  [...categoryLimitsKey(hid), 'history'] as const;

export interface SaveLimitVars {
  target: LimitTarget;
  /** The target has an open limit (`effective_to === null`): PUT, else POST. */
  hasOpenLimit: boolean;
  body: UpdateCategoryLimitRequest;
  /** Ids of the limits in the way, to end them with this save. */
  replaceLimitIds?: string[];
}

/** The cache holds the whole answer; the screens of limits show only the ones
 *  of categories. Outside the hooks, so React Query doesn't rerun it. */
const onlyCategories = (limits: SpendingLimit[]): CategoryLimit[] =>
  limits.filter((l) => l.category_id !== null);

/** Limits of categories; the ones of groups are left out. */
export function useCategoryLimitsQuery(
  hid: string
): UseQueryResult<CategoryLimit[]> {
  return useQuery({
    queryKey: categoryLimitsKey(hid),
    queryFn: () => categoryLimitsApi.list(hid),
    select: onlyCategories,
    ...ALWAYS_FROM_SERVER,
  });
}

/** The limit of one group in force today; null without one. Asks the server
 *  on every mount and focus: another member may have set it a minute ago. */
export function useGroupLimitQuery(
  hid: string,
  groupId: string
): UseQueryResult<GroupLimit | null> {
  return useQuery({
    queryKey: categoryLimitsKey(hid),
    queryFn: () => categoryLimitsApi.list(hid),
    select: (limits) =>
      limits.find(
        (l): l is GroupLimit =>
          l.category_id === null && l.target.id === groupId
      ) ?? null,
    ...ALWAYS_FROM_SERVER,
  });
}

/** Every limit in force today, of categories and of groups. */
export function useLimitsQuery(hid: string): UseQueryResult<SpendingLimit[]> {
  return useQuery({
    queryKey: categoryLimitsKey(hid),
    queryFn: () => categoryLimitsApi.list(hid),
    ...ALWAYS_FROM_SERVER,
  });
}

/** Every version of every limit, of categories and of groups. */
export function useLimitHistoryQuery(
  hid: string
): UseQueryResult<SpendingLimit[]> {
  return useQuery({
    queryKey: categoryLimitHistoryKey(hid),
    queryFn: () => categoryLimitsApi.history(hid),
    ...ALWAYS_FROM_SERVER,
  });
}

/** Puts the server's answer in place of the target's limit in the list. */
function storeLimit(
  client: QueryClient,
  hid: string,
  saved: SpendingLimit
): void {
  const key = targetKey(targetOf(saved));
  const same = (l: SpendingLimit): boolean => targetKey(targetOf(l)) === key;
  client.setQueryData<SpendingLimit[]>(categoryLimitsKey(hid), (list = []) =>
    list.some(same) ? list.map((l) => (same(l) ? saved : l)) : [...list, saved]
  );
  // Marks the list stale without refetching it; the report refetches if shown.
  void client.invalidateQueries({
    queryKey: categoryLimitsKey(hid),
    refetchType: 'none',
  });
  // The history is on screen when a limit is saved, so it refetches.
  void client.invalidateQueries({ queryKey: categoryLimitHistoryKey(hid) });
  void client.invalidateQueries({ queryKey: limitReportKey(hid) });
}

/** Refetches the limits (and the categories, after a 404) of `hid`. */
export function useRefreshCategoryLimits(
  hid: string
): (withCategories: boolean) => void {
  const client = useQueryClient();
  return (withCategories) => {
    void client.invalidateQueries({ queryKey: categoryLimitsKey(hid) });
    void client.invalidateQueries({ queryKey: limitReportKey(hid) });
    if (withCategories) {
      void client.invalidateQueries({
        queryKey: ['households', hid, 'categories'],
      });
      // Inline key: `useCategoryGroups` imports this file.
      void client.invalidateQueries({
        queryKey: ['households', hid, 'category-groups'],
      });
    }
  };
}

/** Sets or changes the limit of a category or of a group. */
export function useSaveLimit(
  hid: string
): UseMutationResult<SpendingLimit, unknown, SaveLimitVars> {
  const client = useQueryClient();
  return useMutation<SpendingLimit, unknown, SaveLimitVars>({
    mutationFn: ({ target, hasOpenLimit, body: values, replaceLimitIds }) => {
      const body = {
        ...values,
        ...(replaceLimitIds && { replace_limit_ids: replaceLimitIds }),
      };
      if (target.type === 'group') {
        return hasOpenLimit
          ? categoryLimitsApi.updateGroup(hid, target.id, body)
          : categoryLimitsApi.createGroup(hid, target.id, body);
      }
      return hasOpenLimit
        ? categoryLimitsApi.update(hid, target.id, body)
        : categoryLimitsApi.create(hid, { category_id: target.id, ...body });
    },
    onSuccess: (saved, { replaceLimitIds }) => {
      storeLimit(client, hid, saved);
      // Other targets' limits ended too: the whole list changed.
      if (replaceLimitIds) {
        void client.invalidateQueries({ queryKey: categoryLimitsKey(hid) });
      }
    },
  });
}

/** Ends the open limit of a category or of a group. */
export function useRemoveLimit(
  hid: string
): UseMutationResult<SpendingLimit, unknown, LimitTarget> {
  const client = useQueryClient();
  return useMutation<SpendingLimit, unknown, LimitTarget>({
    mutationFn: (target) =>
      target.type === 'group'
        ? categoryLimitsApi.removeGroup(hid, target.id)
        : categoryLimitsApi.remove(hid, target.id),
    onSuccess: (saved) => {
      storeLimit(client, hid, saved);
    },
  });
}

export interface SetCarryOverVars {
  target: Pick<LimitTarget, 'type' | 'id'>;
  body: CarryOverRequest;
  /** formatPeriod(...) of the marked period's `carries_to`, for the toast. */
  nextLabel: string;
  /** Budget currency, for the toast amount. */
  currency: string;
}

/** Marks a period "don't carry over" or clears the mark. The server
 *  recomputes the whole chain, so the report is always refetched. */
export function useSetCarryOver(
  hid: string
): UseMutationResult<LimitReportLimit, unknown, SetCarryOverVars> {
  const { t, i18n } = useTranslation('limits');
  const client = useQueryClient();
  return useMutation<LimitReportLimit, unknown, SetCarryOverVars>({
    mutationFn: ({ target, body }) =>
      categoryLimitsApi.setCarryOver(hid, target, body),
    onSuccess: (next, { nextLabel, currency }) => {
      toast({
        title:
          next.limit === null
            ? t('carry.savedNoRate')
            : t('carry.saved', {
                period: nextLabel,
                amount: formatAmount(next.limit, currency, i18n.language),
              }),
      });
    },
    onError: (err, { body }) => {
      // The household provider handles 403 for every mutation.
      if (isHouseholdForbidden(err)) return;
      const status = err instanceof ApiError ? err.status : undefined;
      if (status === 400) {
        // The UI only offers past and current period starts, so a 400 is a bug.
        console.error('carry-over rejected', body, err);
        toast({ title: t('carry.errors.invalid') });
      } else if (status === 404) {
        toast({ title: t('carry.errors.gone') });
      } else {
        toast({ title: t('carry.errors.failed') });
      }
    },
    // Returning the refetch keeps the mutation pending (and the button
    // disabled) until the report shows the new state.
    onSettled: () =>
      client.invalidateQueries({ queryKey: limitReportKey(hid) }),
  });
}
