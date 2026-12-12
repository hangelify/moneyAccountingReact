import { describe, it, expect } from 'vitest';
import {
  makeReport,
  makeReportCategory,
  makeReportGroup,
} from '@/test/limitReport';
import type { LimitReport } from '@/types/limitReport';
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

  it('reads a report of a server older than groups', () => {
    // Before HAN-197: no groups, and categories have no target.
    const { groups: _groups, categories, ...rest } = makeReport();
    const old = {
      ...rest,
      categories: categories.map(({ target: _target, ...c }) => c),
    } as unknown as LimitReport;
    expect(toReportRows(old).map((r) => r.target)).toEqual([
      { type: 'category', id: 'c-food', name: 'Food' },
    ]);
  });
});
