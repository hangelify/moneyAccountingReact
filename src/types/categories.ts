import type { CategoryRef, SubCategoryRef } from './bills';

export interface CategoryResponse {
  id: string;
  name: string;
  description?: string;
  created_at: string;
  updated_at: string;
}

export interface SubCategoryResponse {
  id: string;
  name: string;
  description?: string;
  category_id: string;
  category_name: string;
  created_at: string;
  updated_at: string;
}

/** A category (with its sub-category, if the line had one) used lately. */
export interface RecentCategory {
  category: CategoryRef;
  sub_category: SubCategoryRef | null;
  /** bill_date of the newest bill that used the pair. */
  last_used_at: string;
}
