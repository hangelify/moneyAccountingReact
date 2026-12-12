import { describe, expect, it } from 'vitest';
import { buildLimitHistory, monthLabel, monthRange } from './limitHistory';
import { makeGroupLimit } from '@/test/groupLimit';
import { makeLimit } from './testLimits';

describe('buildLimitHistory', () => {
  it('groups versions by category, newest first', () => {
    const a = makeLimit({
      id: 'a',
      effective_from: '2026-09-01',
      effective_to: '2026-11-01',
      amount: 300,
    });
    const b = makeLimit({
      id: 'b',
      effective_from: '2026-11-01',
      effective_to: null,
      amount: 400,
    });
    const c = makeLimit({ id: 'c', category_id: 'c2' });
    const h = buildLimitHistory([a, b, c]);
    expect(h.get('category:c1')).toEqual([
      { kind: 'version', from: '2026-11-01', lastMonth: null, limit: b },
      {
        kind: 'version',
        from: '2026-09-01',
        lastMonth: '2026-10-01',
        limit: a,
      },
    ]);
    expect(h.get('category:c2')).toHaveLength(1);
  });

  it('inserts a gap between versions', () => {
    const h = buildLimitHistory([
      makeLimit({
        id: 'a',
        effective_from: '2026-03-01',
        effective_to: '2026-05-01',
      }),
      makeLimit({ id: 'b', effective_from: '2026-07-01', effective_to: null }),
    ]);
    expect(h.get('category:c1')?.[1]).toEqual({
      kind: 'gap',
      from: '2026-05-01',
      lastMonth: '2026-06-01',
    });
    expect(h.get('category:c1')).toHaveLength(3);
  });

  it('adds no gap for adjacent versions or after the last closed one', () => {
    const h = buildLimitHistory([
      makeLimit({ effective_from: '2026-09-01', effective_to: '2026-11-01' }),
    ]);
    expect(h.get('category:c1')).toHaveLength(1);
    const adj = buildLimitHistory([
      makeLimit({
        id: 'a',
        effective_from: '2026-09-01',
        effective_to: '2026-11-01',
      }),
      makeLimit({ id: 'b', effective_from: '2026-11-01', effective_to: null }),
    ]);
    expect(adj.get('category:c1')).toHaveLength(2);
  });

  it('keeps an ending version closed', () => {
    const h = buildLimitHistory([
      makeLimit({ effective_from: '2026-09-01', effective_to: '2026-12-01' }),
    ]);
    expect(h.get('category:c1')?.[0]).toMatchObject({
      kind: 'version',
      lastMonth: '2026-11-01',
    });
  });

  it('sorts by effective_from even if input is unsorted', () => {
    const h = buildLimitHistory([
      makeLimit({ id: 'b', effective_from: '2026-11-01', effective_to: null }),
      makeLimit({
        id: 'a',
        effective_from: '2026-09-01',
        effective_to: '2026-11-01',
      }),
    ]);
    expect(h.get('category:c1')?.map((e) => e.from)).toEqual([
      '2026-11-01',
      '2026-09-01',
    ]);
  });
});

describe('buildLimitHistory keys', () => {
  it("keeps a group's versions apart from a category with the same id", () => {
    const h = buildLimitHistory([
      makeLimit({ category_id: 'c1' }),
      makeGroupLimit('c1'),
    ]);
    expect([...h.keys()].sort((a, b) => a.localeCompare(b))).toEqual([
      'category:c1',
      'group:c1',
    ]);
  });
});

describe('month labels', () => {
  it('monthLabel formats a month', () => {
    expect(monthLabel('2026-11-01', 'en')).toBe('Nov 2026');
  });

  it('monthRange collapses a single month', () => {
    expect(monthRange('2026-11-01', '2026-11-01', 'en')).toBe('Nov 2026');
  });

  it('monthRange within one year', () => {
    expect(monthRange('2026-09-01', '2026-10-01', 'en')).toBe('Sep–Oct 2026');
  });

  it('monthRange across years', () => {
    expect(monthRange('2026-11-01', '2027-02-01', 'en')).toBe(
      'Nov 2026 – Feb 2027'
    );
  });
});
