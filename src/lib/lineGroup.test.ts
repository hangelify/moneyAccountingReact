import { describe, it, expect } from 'vitest';
import type { CategoryGroupList } from '@/types/categoryGroups';
import { categoryPatch, groupOfCategory } from './lineGroup';

const list: CategoryGroupList = {
  groups: [
    {
      id: 'g1',
      name: 'Food',
      sort_order: 0,
      template_key: null,
      created_at: '',
      updated_at: '',
      categories: [{ id: 'c1', name: 'Dairy' }],
    },
    {
      id: 'g2',
      name: 'Pets',
      sort_order: 1,
      template_key: null,
      created_at: '',
      updated_at: '',
      categories: [{ id: 'c2', name: 'Pet food' }],
    },
  ],
  ungrouped: [{ id: 'c3', name: 'Misc' }],
};

const FOOD = { id: 'g1', name: 'Food', manual: false };
const PETS_MANUAL = { id: 'g2', name: 'Pets', manual: true };
const dairy = { category: { id: 'c1', name: 'Dairy' }, sub_category: null };
const misc = { category: { id: 'c3', name: 'Misc' }, sub_category: null };
const BASE = { category_confidence: 1, category_reasoning: undefined };

describe('groupOfCategory', () => {
  it('finds the group of a category', () => {
    expect(groupOfCategory(list, 'c1')).toEqual(FOOD);
  });

  it('answers null for an ungrouped category', () => {
    expect(groupOfCategory(list, 'c3')).toBeNull();
  });
});

describe('categoryPatch', () => {
  it('moves a non-manual group with the category', () => {
    expect(categoryPatch({ group: null }, dairy, list)).toEqual({
      ...dairy,
      ...BASE,
      group: FOOD,
    });
  });

  it('keeps a manual group', () => {
    expect(categoryPatch({ group: PETS_MANUAL }, dairy, list)).toEqual({
      ...dairy,
      ...BASE,
    });
  });

  it('clears a non-manual group for a category in no group', () => {
    expect(categoryPatch({ group: FOOD }, misc, list)).toMatchObject({
      group: null,
    });
    expect(
      categoryPatch(
        { group: FOOD },
        { category: null, sub_category: null },
        list
      )
    ).toMatchObject({ group: null });
  });

  it('leaves the group while groups are not loaded', () => {
    expect(categoryPatch({ group: FOOD }, misc, undefined)).not.toHaveProperty(
      'group'
    );
  });

  it('drops a non-manual group when the category is cleared before groups load', () => {
    expect(
      categoryPatch(
        { group: FOOD },
        { category: null, sub_category: null },
        undefined
      )
    ).toMatchObject({ group: null });
  });

  it('sends no group when it stays the same', () => {
    expect(categoryPatch({ group: FOOD }, dairy, list)).not.toHaveProperty(
      'group'
    );
  });
});
