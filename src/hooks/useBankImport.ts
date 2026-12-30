import { useQuery, type UseQueryResult } from '@tanstack/react-query';
import { bankImportsApi } from '@/api/bankImports';
import { useActiveHouseholdId } from '@/contexts/HouseholdContext';
import type { BankImport } from '@/types/bankImports';
import { ALWAYS_FROM_SERVER } from './alwaysFromServer';

/** An import of the active budget, in any status. */
export function useBankImport(
  id: string | undefined
): UseQueryResult<BankImport> {
  const hid = useActiveHouseholdId();
  return useQuery({
    queryKey: ['households', hid, 'bank-imports', id],
    queryFn: () =>
      hid !== null && id !== undefined
        ? bankImportsApi.get(hid, id)
        : Promise.reject(new Error('an import needs a household and an id')),
    enabled: hid !== null && id !== undefined,
    ...ALWAYS_FROM_SERVER,
  });
}
