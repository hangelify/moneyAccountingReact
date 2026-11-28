export const CATEGORY_LIMITS_ENDPOINTS = {
  LIST: '/category-limits',
  REPORT: '/category-limits/report',
  ONE: (categoryId: string): string => `/category-limits/${categoryId}`,
} as const;
