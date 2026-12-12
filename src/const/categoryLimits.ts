export const CATEGORY_LIMITS_ENDPOINTS = {
  LIST: '/category-limits',
  REPORT: '/category-limits/report',
  ONE: (categoryId: string): string => `/category-limits/${categoryId}`,
  GROUP: (groupId: string): string => `/category-limits/groups/${groupId}`,
  CARRY_OVER: (categoryId: string): string =>
    `/category-limits/${categoryId}/carry-over`,
} as const;
