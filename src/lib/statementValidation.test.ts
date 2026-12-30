import { describe, expect, it } from 'vitest';
import { validateStatementFile } from './statementValidation';

const MAX = 5 * 1024 * 1024;

function makeFile(name: string, type: string, size = 1024): File {
  const file = new File(['x'], name, { type });
  Object.defineProperty(file, 'size', { value: size });
  return file;
}

describe('validateStatementFile', () => {
  it.each([
    ['a.pdf', 'application/pdf'],
    // A phone may give no type.
    ['a.pdf', ''],
    ['A.PDF', ''],
    ['statement', 'application/pdf'],
  ])('accepts "%s" of type "%s"', (name, type) => {
    expect(validateStatementFile(makeFile(name, type))).toBeNull();
  });

  it.each([
    ['a.png', 'image/png'],
    ['a.xlsx', ''],
    ['pdf', ''],
  ])('rejects "%s" of type "%s"', (name, type) => {
    expect(validateStatementFile(makeFile(name, type))).toBe(
      'unsupported_format'
    );
  });

  it.each([
    [0, 'empty_file'],
    [1, null],
    [MAX, null],
    [MAX + 1, 'too_large'],
  ])('a PDF of %i bytes gives %s', (size, expected) => {
    expect(
      validateStatementFile(makeFile('a.pdf', 'application/pdf', size))
    ).toBe(expected);
  });

  it('checks the format before the size', () => {
    expect(validateStatementFile(makeFile('a.png', 'image/png', 0))).toBe(
      'unsupported_format'
    );
  });
});
