import { describe, it, expect } from 'vitest';
import { makeReportGroup } from './limitReport';

describe('makeReportGroup', () => {
  it('group fixture categories sum to its spent', () => {
    const g = makeReportGroup();
    const sum = g.categories.reduce((s, c) => s + c.spent, 0);
    expect(sum).toBe(g.spent);
    expect(g.categories.length).toBeGreaterThan(0);
  });
});
