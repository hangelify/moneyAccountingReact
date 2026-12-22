export const BILLS_ENDPOINTS = {
  PARSE_PHOTO: '/bills/parse-photo',
  PARSE_PHOTOS: '/bills/parse-photos',
  EVENTS: '/bills/events',
  BATCH: (id: string): string => `/bill-batches/${id}`,
  RETRY: (id: string): string => `/bills/${id}/retry`,
  DRAFT_IMAGE: (id: string): string => `/bills/drafts/${id}/image`,
  LIST: '/bills',
  BY_CATEGORY: (id: string): string => `/bills/by-category/${id}`,
  BY_CATEGORY_GROUP: (id: string): string => `/bills/by-category-group/${id}`,
  OUTSIDE_LIMITS: '/bills/outside-limits',
  DRAFTS: '/bills/drafts',
  DETAIL: (id: string): string => `/bills/${id}`,
  CONFIRM: (id: string): string => `/bills/${id}/confirm`,
  MARK_DUPLICATE: (id: string): string => `/bills/${id}/mark-duplicate`,
  UNMARK_DUPLICATE: (id: string): string => `/bills/${id}/unmark-duplicate`,
  DISMISS_DUPLICATE: (id: string): string => `/bills/${id}/dismiss-duplicate`,
  DUPLICATE_SUGGESTIONS: '/bills/duplicate-suggestions',
  MOVE: '/bills/move',
  MANUAL_BATCH: '/bills/manual-batch',
} as const;

/** Rows in one manual batch, same as the server's `MAX_MANUAL_BATCH_ROWS`. */
export const MAX_MANUAL_BATCH_ROWS = 50;
/** Length of a manual row's note and market name, as the server allows. */
export const MAX_MANUAL_TEXT = 255;
/** Upper bound of a money amount, same as the server's `MAX_MONEY_AMOUNT`. */
export const MAX_MONEY_AMOUNT = 1e12;
/** Parts of one split manual row, same as the server (HAN-175). */
export const MIN_MANUAL_PARTS = 2;
export const MAX_MANUAL_PARTS = 20;

export const BILL_IMAGE_MIME_TYPES = [
  'image/jpeg',
  'image/png',
  'image/webp',
] as const;

export type BillImageMime = (typeof BILL_IMAGE_MIME_TYPES)[number];

export const BILL_IMAGE_MAX_BYTES = 10 * 1024 * 1024;

// Batch photo upload: 2 to 20 photos; one photo uses the parse-photo flow.
export const BATCH_MAX_FILES = 20;
export const RESIZE_MAX_BYTES = 2.5 * 1024 * 1024;
export const RESIZE_MAX_SIDE = 3000;
export const RESIZE_JPEG_QUALITY = 0.85;
