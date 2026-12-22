import { describe, expect, it } from 'vitest';
import type {
  CategoryGroup,
  CategoryGroupList,
  CategoryRef,
} from '@/types/categoryGroups';
import { withMovedCategory } from './categoryGroupList';

const BREAD = { id: 'c1', name: 'Bread' };
const DAIRY = { id: 'c2', name: 'Dairy' };
const CAT = { id: 'c3', name: 'Cat Supplies' };
const ELECTRONICS = { id: 'c4', name: 'Electronics' };

const group = (id: string, categories: CategoryRef[]): CategoryGroup => ({
  id,
  name: id,
  sort_order: 0,
  template_key: null,
  created_at: '2026-12-10T00:00:00Z',
  updated_at: '2026-12-10T00:00:00Z',
  categories,
});
const LIST: CategoryGroupList = {
  groups: [group('g1', [BREAD, DAIRY]), group('g2', [CAT])],
  ungrouped: [ELECTRONICS],
};

describe('withMovedCategory', () => {
  it('moves a category between groups, by name', () => {
    expect(withMovedCategory(LIST, BREAD, 'g2')).toEqual({
      groups: [group('g1', [DAIRY]), group('g2', [BREAD, CAT])],
      ungrouped: [ELECTRONICS],
    });
  });

  it('takes a category out of its group', () => {
    expect(withMovedCategory(LIST, BREAD, null)).toEqual({
      groups: [group('g1', [DAIRY]), group('g2', [CAT])],
      ungrouped: [BREAD, ELECTRONICS],
    });
  });

  it('puts an ungrouped category into a group', () => {
    expect(withMovedCategory(LIST, ELECTRONICS, 'g1')).toEqual({
      groups: [group('g1', [BREAD, DAIRY, ELECTRONICS]), group('g2', [CAT])],
      ungrouped: [],
    });
  });

  it('keeps the list when the group is not in it', () => {
    expect(withMovedCategory(LIST, BREAD, 'g9')).toEqual(LIST);
  });
});
