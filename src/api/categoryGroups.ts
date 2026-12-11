import { apiClient } from '@/auth/apiClient';
import { CATEGORY_GROUPS_ENDPOINTS } from '@/const/categoryGroups';
import { householdPath } from '@/const/households';
import type { CategoryGroupList } from '@/types/categoryGroups';

export const categoryGroupsApi = {
  list: async (hid: string): Promise<CategoryGroupList> => {
    const { data } = await apiClient.get<CategoryGroupList>(
      householdPath(hid, CATEGORY_GROUPS_ENDPOINTS.LIST)
    );
    return data;
  },
};
