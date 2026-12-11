import { apiClient } from '@/auth/apiClient';
import { CATEGORY_GROUPS_ENDPOINTS } from '@/const/categoryGroups';
import { householdPath } from '@/const/households';
import type {
  CategoryGroupList,
  SavedCategoryGroup,
} from '@/types/categoryGroups';

export const categoryGroupsApi = {
  list: async (hid: string): Promise<CategoryGroupList> => {
    const { data } = await apiClient.get<CategoryGroupList>(
      householdPath(hid, CATEGORY_GROUPS_ENDPOINTS.LIST)
    );
    return data;
  },

  /** The server puts the new group after the others. */
  create: async (
    hid: string,
    body: { name: string }
  ): Promise<SavedCategoryGroup> => {
    const { data } = await apiClient.post<SavedCategoryGroup>(
      householdPath(hid, CATEGORY_GROUPS_ENDPOINTS.LIST),
      body
    );
    return data;
  },

  /** Changes only the sent fields; the other groups keep their position. */
  update: async (
    hid: string,
    id: string,
    body: { name?: string; sort_order?: number }
  ): Promise<SavedCategoryGroup> => {
    const { data } = await apiClient.put<SavedCategoryGroup>(
      householdPath(hid, CATEGORY_GROUPS_ENDPOINTS.ONE(id)),
      body
    );
    return data;
  },

  /** The categories of the group stay, in no group; its limit ends. */
  remove: async (hid: string, id: string): Promise<void> => {
    await apiClient.delete(
      householdPath(hid, CATEGORY_GROUPS_ENDPOINTS.ONE(id))
    );
  },

  /** Adds categories to the group, out of any other. A 409 names the limits in
   *  the way; with their ids in `replace_limit_ids` the server ends them. */
  assignCategories: async (
    hid: string,
    id: string,
    body: { category_ids: string[]; replace_limit_ids?: string[] }
  ): Promise<void> => {
    await apiClient.put(
      householdPath(hid, CATEGORY_GROUPS_ENDPOINTS.CATEGORIES(id)),
      body
    );
  },

  /** The category is in no group then. 404 when it isn't in this one. */
  removeCategory: async (
    hid: string,
    id: string,
    categoryId: string
  ): Promise<void> => {
    await apiClient.delete(
      householdPath(hid, CATEGORY_GROUPS_ENDPOINTS.CATEGORY(id, categoryId))
    );
  },
};
