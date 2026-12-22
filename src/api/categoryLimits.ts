import { apiClient } from '@/auth/apiClient';
import { CATEGORY_LIMITS_ENDPOINTS } from '@/const/categoryLimits';
import { householdPath } from '@/const/households';
import type {
  CategoryLimit,
  CreateCategoryLimitRequest,
  GroupLimit,
  LimitTarget,
  SpendingLimit,
  UpdateCategoryLimitRequest,
} from '@/types/categoryLimits';
import type {
  CarryOverRequest,
  LimitReport,
  LimitReportLimit,
  LimitReportParams,
} from '@/types/limitReport';

export const categoryLimitsApi = {
  /** Limits in force today (open and ending), one per category or group. */
  list: async (hid: string): Promise<SpendingLimit[]> => {
    const { data } = await apiClient.get<SpendingLimit[]>(
      householdPath(hid, CATEGORY_LIMITS_ENDPOINTS.LIST)
    );
    return data;
  },

  /** Every version of every limit, past and current. */
  history: async (hid: string): Promise<SpendingLimit[]> => {
    const { data } = await apiClient.get<SpendingLimit[]>(
      householdPath(hid, CATEGORY_LIMITS_ENDPOINTS.LIST),
      { params: { include_history: true } }
    );
    return data;
  },

  /** Limits versus spending for the period starting at `p.date`. */
  report: async (hid: string, p: LimitReportParams): Promise<LimitReport> => {
    const { data } = await apiClient.get<LimitReport>(
      householdPath(hid, CATEGORY_LIMITS_ENDPOINTS.REPORT),
      { params: { period_type: p.type, date: p.date } }
    );
    return data;
  },

  create: async (
    hid: string,
    body: CreateCategoryLimitRequest
  ): Promise<CategoryLimit> => {
    const { data } = await apiClient.post<CategoryLimit>(
      householdPath(hid, CATEGORY_LIMITS_ENDPOINTS.LIST),
      body
    );
    return data;
  },

  update: async (
    hid: string,
    categoryId: string,
    body: UpdateCategoryLimitRequest
  ): Promise<CategoryLimit> => {
    const { data } = await apiClient.put<CategoryLimit>(
      householdPath(hid, CATEGORY_LIMITS_ENDPOINTS.ONE(categoryId)),
      body
    );
    return data;
  },

  /** Marks a period "don't carry over" (or clears the mark); returns the
   *  category's or group's row for the next period. */
  setCarryOver: async (
    hid: string,
    target: Pick<LimitTarget, 'type' | 'id'>,
    body: CarryOverRequest
  ): Promise<LimitReportLimit> => {
    const path =
      target.type === 'group'
        ? CATEGORY_LIMITS_ENDPOINTS.GROUP_CARRY_OVER(target.id)
        : CATEGORY_LIMITS_ENDPOINTS.CARRY_OVER(target.id);
    const { data } = await apiClient.put<LimitReportLimit>(
      householdPath(hid, path),
      body
    );
    return data;
  },

  /** Ends the open limit at the end of its current period. */
  remove: async (hid: string, categoryId: string): Promise<CategoryLimit> => {
    const { data } = await apiClient.delete<CategoryLimit>(
      householdPath(hid, CATEGORY_LIMITS_ENDPOINTS.ONE(categoryId))
    );
    return data;
  },

  /** Sets the limit of a group (it has no open one). */
  createGroup: async (
    hid: string,
    groupId: string,
    body: UpdateCategoryLimitRequest
  ): Promise<GroupLimit> => {
    const { data } = await apiClient.post<GroupLimit>(
      householdPath(hid, CATEGORY_LIMITS_ENDPOINTS.GROUP(groupId)),
      body
    );
    return data;
  },

  /** Changes the open limit of a group. */
  updateGroup: async (
    hid: string,
    groupId: string,
    body: UpdateCategoryLimitRequest
  ): Promise<GroupLimit> => {
    const { data } = await apiClient.put<GroupLimit>(
      householdPath(hid, CATEGORY_LIMITS_ENDPOINTS.GROUP(groupId)),
      body
    );
    return data;
  },

  /** Ends the open limit of a group at the end of its current period. */
  removeGroup: async (hid: string, groupId: string): Promise<GroupLimit> => {
    const { data } = await apiClient.delete<GroupLimit>(
      householdPath(hid, CATEGORY_LIMITS_ENDPOINTS.GROUP(groupId))
    );
    return data;
  },
};
