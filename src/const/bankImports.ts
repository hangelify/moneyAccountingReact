/** Statement import is shown only in local development: an uploaded statement
 *  can't be turned into bills yet. HAN-82 adds that and removes this switch. */
export const BANK_IMPORT_ENABLED: boolean = import.meta.env.DEV;

export const BANK_IMPORTS_ENDPOINTS = {
  LIST: '/bank-imports',
  DETAIL: (id: string): string => `/bank-imports/${id}`,
} as const;

/** The name too: a phone may give a PDF no type. */
export const STATEMENT_ACCEPT = 'application/pdf,.pdf';

/** Same as the server's `MAX_STATEMENT_BYTES`. */
export const STATEMENT_MAX_BYTES = 5 * 1024 * 1024;
