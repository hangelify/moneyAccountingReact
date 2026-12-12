import { describe, it, expect } from 'vitest';
import {
  makeReport,
  makeReportCategory,
  makeReportGroup,
} from '@/test/limitReport';
import { toReportRows } from './reportRows';

describe('toReportRows', () => {
  it('merges categories and groups into one sorted list', () => {
    const group = makeReportGroup();
    const rows = toReportRows(
      makeReport({
        categories: [makeReportCategory({ category_archived: true })],
        groups: [group],
      })
    );
    expect(rows.map((r) => r.target.name)).toEqual(['Groceries', 'Food']);
    const [g, c] = rows;
    expect(g?.target.type).toBe('group');
    expect(g?.breakdown).toEqual(group.categories);
    expect(g?.archived).toBe(false);
    expect(g?.spent).toBe(448);
    expect(c?.target).toEqual({ type: 'category', id: 'c-food', name: 'Food' });
    expect(c?.breakdown).toBeNull();
    expect(c?.archived).toBe(true);
  });

  it('reads a report without groups', () => {
    const { groups: _groups, ...report } = makeReport();
    expect(toReportRows(report).map((r) => r.target.id)).toEqual(['c-food']);
  });
});
