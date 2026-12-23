import { useMemo } from 'react';
import { useQuery, type UseQueryResult } from '@tanstack/react-query';
import { useActiveHouseholdId } from '@/contexts/HouseholdContext';
import { categoriesApi, subCategoriesApi } from '@/api/categories';
import { ALWAYS_FROM_SERVER } from './alwaysFromServer';
import { buildCategoryTree } from './categoryTree';
import type { CategoryNode } from './categoryTree';
import type { CategoryResponse } from '@/types/categories';

export interface UseCategoryTreeResult {
  status: 'pending' | 'success' | 'error';
  tree: CategoryNode[];
  refetch: () => void;
}

const STALE_TIME = 5 * 60 * 1000;

/** Top-level categories of household `hid` (not deleted). */
function useHouseholdCategories(
  hid: string | null
): UseQueryResult<CategoryResponse[]> {
  return useQuery({
    queryKey: ['households', hid, 'categories'],
    queryFn: () => categoriesApi.list(hid!),
    enabled: hid !== null,
    staleTime: STALE_TIME,
    ...ALWAYS_FROM_SERVER,
  });
}

/** The household's categories with their sub-categories, for picking. */
export function useCategoryTree(): UseCategoryTreeResult {
  const hid = useActiveHouseholdId();
  const categories = useHouseholdCategories(hid);
  const subCategories = useQuery({
    queryKey: ['households', hid, 'sub-categories'],
    queryFn: () => subCategoriesApi.list(hid!),
    enabled: hid !== null,
    staleTime: STALE_TIME,
    ...ALWAYS_FROM_SERVER,
  });

  const tree = useMemo(
    () =>
      categories.data && subCategories.data
        ? buildCategoryTree(categories.data, subCategories.data)
        : [],
    [categories.data, subCategories.data]
  );

  const queries = [categories, subCategories];
  // Only a list that never loaded is an error: a failed refetch keeps the tree.
  const failed = queries.filter((q) => q.isError && q.data === undefined);
  const status =
    failed.length > 0
      ? 'error'
      : queries.some((q) => q.isPending)
        ? 'pending'
        : 'success';

  return {
    status,
    tree,
    refetch: () => {
      for (const q of failed.length > 0 ? failed : queries) void q.refetch();
    },
  };
}
