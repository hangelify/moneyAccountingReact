export const CATEGORY_LIMITS_ENDPOINTS = {
  LIST: '/category-limits',
  REPORT: '/category-limits/report',
  ONE: (categoryId: string): string => `/category-limits/${categoryId}`,
  GROUP: (groupId: string): string => `/category-limits/groups/${groupId}`,
  CARRY_OVER: (categoryId: string): string =>
    `/category-limits/${categoryId}/carry-over`,
  GROUP_CARRY_OVER: (groupId: string): string =>
    `/category-limits/groups/${groupId}/carry-over`,
} as const;
