import { withHid } from './billPath';

/** Link to an import that carries its budget, so it opens in the right one. */
export function bankImportPath(id: string, hid: string): string {
  return `/bank-imports/${id}${withHid('', hid)}`;
}
