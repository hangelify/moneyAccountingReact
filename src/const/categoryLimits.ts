export const CATEGORY_LIMITS_ENDPOINTS = {
  LIST: '/category-limits',
  REPORT: '/category-limits/report',
  ONE: (categoryId: string): string => `/category-limits/${categoryId}`,
  CARRY_OVER: (categoryId: string): string =>
    `/category-limits/${categoryId}/carry-over`,
} as const;
