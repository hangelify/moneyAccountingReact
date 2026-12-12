import { describe, it, expect } from 'vitest';
import type { LimitReportGroupCategory } from '@/types/limitReport';
import { isManualLine } from './manualLines';

const line = (
  o: Partial<LimitReportGroupCategory> = {}
): LimitReportGroupCategory => ({
  category_id: 'c-dairy',
  category_name: 'Dairy',
  category_archived: false,
  spent: 10,
  unconverted_lines: 0,
  ...o,
});
const members = new Set(['c-dairy']);

describe('isManualLine', () => {
  it('marks lines without a category, even without the group list', () => {
    expect(
      isManualLine(line({ category_id: null, category_name: null }), null)
    ).toBe(true);
  });

  it('leaves a category of the group unmarked', () => {
    expect(isManualLine(line(), members)).toBe(false);
  });

  it('marks a category from outside the group', () => {
    expect(isManualLine(line({ category_id: 'c-cat' }), members)).toBe(true);
  });

  it('leaves categories unmarked without the group list', () => {
    expect(isManualLine(line({ category_id: 'c-cat' }), null)).toBe(false);
  });

  it('leaves an archived category unmarked', () => {
    expect(
      isManualLine(
        line({ category_id: 'c-old', category_archived: true }),
        members
      )
    ).toBe(false);
  });
});
