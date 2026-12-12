export interface CategoryRef {
  id: string;
  name: string;
}

export interface CategoryGroup {
  id: string;
  name: string;
  sort_order: number;
  /** The app's key of a default group; null for the user's own. */
  template_key: string | null;
  created_at: string;
  updated_at: string;
  categories: CategoryRef[];
}

/** What creating or changing a group answers. */
export type SavedCategoryGroup = Omit<CategoryGroup, 'categories'>;

/** A budget's groups and the categories in none, in the server's order. */
export interface CategoryGroupList {
  groups: CategoryGroup[];
  ungrouped: CategoryRef[];
}

/** A bill line's group as the server answers it. `manual`: set on the line. */
export interface LineGroup {
  id: string;
  name: string;
  manual: boolean;
}
