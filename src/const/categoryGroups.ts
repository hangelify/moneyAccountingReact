export const CATEGORY_GROUPS_ENDPOINTS = {
  LIST: '/category-groups',
  ONE: (id: string): string => `/category-groups/${id}`,
  CATEGORIES: (id: string): string => `/category-groups/${id}/categories`,
  CATEGORY: (id: string, categoryId: string): string =>
    `/category-groups/${id}/categories/${categoryId}`,
} as const;
