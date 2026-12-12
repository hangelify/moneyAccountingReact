import type { LimitPeriodType } from '@/lib/limitPeriods';

/** One version of a category's spending limit (server `CategoryLimitDto`). */
export interface CategoryLimit {
  id: string;
  category_id: string;
  category_name: string;
  category_archived: boolean;
  period_type: LimitPeriodType;
  amount: number;
  currency: string;
  /** First day the version applies, `YYYY-MM-DD`. */
  effective_from: string;
  /** First day it no longer applies; `null` while the limit is open. */
  effective_to: string | null;
}

/** The limit of a category group: no category, see `target`. */
export interface GroupLimit extends Omit<
  CategoryLimit,
  'category_id' | 'category_name' | 'category_archived'
> {
  category_id: null;
  category_name: null;
  category_archived: null;
  target: { type: 'group'; id: string; name: string };
}

/** What `GET /category-limits` lists: limits of groups and of categories. */
export type SpendingLimit = CategoryLimit | GroupLimit;

/** What a limit applies to: one category or one category group. */
export interface LimitTarget {
  type: 'category' | 'group';
  id: string;
  name: string;
}

export interface CreateCategoryLimitRequest {
  category_id: string;
  period_type: LimitPeriodType;
  amount: number;
  /** Ids of the limits in the way (a `409`'s `conflicts`): they end at once. */
  replace_limit_ids?: string[];
}

export type UpdateCategoryLimitRequest = Omit<
  CreateCategoryLimitRequest,
  'category_id'
>;
