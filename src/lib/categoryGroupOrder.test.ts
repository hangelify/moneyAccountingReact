import { describe, it, expect } from 'vitest';
import type { CategoryGroup } from '@/types/categoryGroups';
import { moveGroup, orderChanges } from './categoryGroupOrder';

const groups = (...list: [id: string, sort_order: number][]): CategoryGroup[] =>
  list.map(([id, sort_order]) => ({
    id,
    name: id,
    sort_order,
    template_key: null,
    created_at: '2026-12-10T00:00:00Z',
    updated_at: '2026-12-10T00:00:00Z',
    categories: [],
  }));

describe('moveGroup', () => {
  const list = groups(['a', 0], ['b', 1], ['c', 2]);

  it('swaps a group with the one above or below', () => {
    expect(moveGroup(list, 1, -1).map((g) => g.id)).toEqual(['b', 'a', 'c']);
    expect(moveGroup(list, 1, 1).map((g) => g.id)).toEqual(['a', 'c', 'b']);
    expect(list.map((g) => g.id)).toEqual(['a', 'b', 'c']);
  });
});

describe('orderChanges', () => {
  it('changes only what moved', () => {
    expect(orderChanges(groups(['b', 1], ['a', 0], ['c', 2]))).toEqual([
      { id: 'b', sort_order: 0 },
      { id: 'a', sort_order: 1 },
    ]);
  });

  it('separates equal positions', () => {
    expect(orderChanges(groups(['b', 0], ['a', 0], ['c', 0]))).toEqual([
      { id: 'a', sort_order: 1 },
      { id: 'c', sort_order: 2 },
    ]);
  });

  it('closes gaps left by a delete', () => {
    expect(orderChanges(groups(['b', 3], ['a', 0], ['c', 5]))).toEqual([
      { id: 'b', sort_order: 0 },
      { id: 'a', sort_order: 1 },
      { id: 'c', sort_order: 2 },
    ]);
  });
});
