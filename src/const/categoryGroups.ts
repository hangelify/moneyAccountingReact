export const CATEGORY_GROUPS_ENDPOINTS = {
  LIST: '/category-groups',
  ONE: (id: string): string => `/category-groups/${id}`,
} as const;
