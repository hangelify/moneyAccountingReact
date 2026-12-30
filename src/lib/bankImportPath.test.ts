import { expect, it } from 'vitest';
import { bankImportPath } from './bankImportPath';

it('links to an import together with its budget', () => {
  expect(bankImportPath('i1', 'hh-1')).toBe('/bank-imports/i1?hid=hh-1');
});
