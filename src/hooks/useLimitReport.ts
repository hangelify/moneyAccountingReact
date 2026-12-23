import { useQuery, type UseQueryResult } from '@tanstack/react-query';
import { useActiveHouseholdId } from '@/contexts/HouseholdContext';
import { categoryLimitsApi } from '@/api/categoryLimits';
import type { LimitReport, LimitReportParams } from '@/types/limitReport';
import { ALWAYS_FROM_SERVER } from './alwaysFromServer';

/** Under ['households', hid, 'dashboard'] so bill mutations refresh it. */
export const limitReportKey = (hid: string) =>
  ['households', hid, 'dashboard', 'limits-report'] as const;

export function useLimitReport(
  params: LimitReportParams | null
): UseQueryResult<LimitReport> {
  const hid = useActiveHouseholdId();
  return useQuery({
    queryKey: [...limitReportKey(hid ?? ''), params],
    queryFn: () =>
      hid !== null && params !== null
        ? categoryLimitsApi.report(hid, params)
        : Promise.reject(
            new Error('limits report needs a household and period')
          ),
    enabled: hid !== null && params !== null,
    // Keep the previous report only within one household, never across a switch.
    placeholderData: (prev, prevQuery) =>
      prevQuery?.queryKey[1] === hid ? prev : undefined,
    ...ALWAYS_FROM_SERVER,
  });
}
