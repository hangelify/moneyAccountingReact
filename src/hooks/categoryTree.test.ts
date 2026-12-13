import { describe, it, expect } from 'vitest';
import type { CategoryResponse, SubCategoryResponse } from '@/types/categories';
import type { CategoryGroupList } from '@/types/categoryGroups';
import {
  buildCategoryTree,
  buildGroupedTree,
  filterGroupedTree,
  filterTree,
} from './categoryTree';
import type { CategoryNode } from './categoryTree';

function cat(id: string, name: string): CategoryResponse {
  return { id, name, created_at: '', updated_at: '' };
}

function sub(
  id: string,
  name: string,
  categoryId: string
): SubCategoryResponse {
  return {
    id,
    name,
    category_id: categoryId,
    category_name: '',
    created_at: '',
    updated_at: '',
  };
}

describe('buildCategoryTree', () => {
  it('keeps a category without sub-categories', () => {
    const tree = buildCategoryTree(
      [cat('c1', 'Dairy'), cat('c2', 'Snacks')],
      [sub('s1', 'Cheese', 'c1')]
    );
    expect(tree.find((node) => node.id === 'c2')).toEqual({
      id: 'c2',
      name: 'Snacks',
      subs: [],
    });
  });

  it('drops a sub-category whose category is missing', () => {
    const tree = buildCategoryTree(
      [cat('c1', 'Dairy')],
      [sub('s1', 'Cheese', 'c1'), sub('s2', 'Lost', 'gone')]
    );
    expect(tree.flatMap((node) => node.subs.map((s) => s.id))).toEqual(['s1']);
  });

  it('sorts categories and subs', () => {
    const tree = buildCategoryTree(
      [cat('c2', 'Snacks'), cat('c1', 'Dairy')],
      [sub('s2', 'Milk', 'c1'), sub('s1', 'Cheese', 'c1')]
    );
    expect(tree.map((node) => node.name)).toEqual(['Dairy', 'Snacks']);
    expect(tree[0]!.subs.map((s) => s.name)).toEqual(['Cheese', 'Milk']);
  });
});

describe('filterTree', () => {
  const tree: CategoryNode[] = [
    {
      id: 'c1',
      name: 'Dairy',
      subs: [
        { id: 's1', name: 'Cheese' },
        { id: 's2', name: 'Milk' },
      ],
    },
    {
      id: 'c2',
      name: 'Snacks',
      subs: [
        { id: 's3', name: 'Cheese crackers' },
        { id: 's4', name: 'Chips' },
      ],
    },
  ];

  const names = (nodes: CategoryNode[]): string[][] =>
    nodes.map((node) => [node.name, ...node.subs.map((s) => s.name)]);

  it('returns the tree for an empty query', () => {
    expect(filterTree(tree, '')).toEqual(tree);
  });

  it('treats a blank query as empty', () => {
    expect(filterTree(tree, '   ')).toEqual(tree);
  });

  it('keeps all subs of a matching category', () => {
    expect(names(filterTree(tree, 'dai'))).toEqual([
      ['Dairy', 'Cheese', 'Milk'],
    ]);
  });

  it('keeps only matching subs otherwise', () => {
    expect(names(filterTree(tree, 'chee'))).toEqual([
      ['Dairy', 'Cheese'],
      ['Snacks', 'Cheese crackers'],
    ]);
  });

  it('ignores case and surrounding spaces', () => {
    expect(names(filterTree(tree, '  MILK '))).toEqual([['Dairy', 'Milk']]);
  });

  it('returns nothing when nothing matches', () => {
    expect(filterTree(tree, 'zzz')).toEqual([]);
  });
});

describe('buildGroupedTree', () => {
  const tree: CategoryNode[] = [
    { id: 'c3', name: 'Bread', subs: [] },
    { id: 'c1', name: 'Dairy', subs: [{ id: 's1', name: 'Cheese' }] },
    { id: 'c2', name: 'Snacks', subs: [] },
  ];
  const groceries = { id: 'g1', name: 'Groceries' };
  const pets = { id: 'g2', name: 'Pets' };
  const list = (ungroupedSnacks: boolean): CategoryGroupList => ({
    groups: [
      {
        ...groceries,
        sort_order: 0,
        template_key: null,
        created_at: '',
        updated_at: '',
        categories: [
          { id: 'c1', name: 'Dairy' },
          { id: 'c3', name: 'Bread' },
          ...(ungroupedSnacks ? [] : [{ id: 'c2', name: 'Snacks' }]),
        ],
      },
      {
        ...pets,
        sort_order: 1,
        template_key: null,
        created_at: '',
        updated_at: '',
        categories: [],
      },
    ],
    ungrouped: [],
  });

  it('lists groups in order with their categories, then the ungrouped', () => {
    expect(buildGroupedTree(tree, list(true))).toEqual([
      { group: groceries, categories: [tree[1], tree[0]] },
      { group: pets, categories: [] },
      { group: null, categories: [tree[2]] },
    ]);
  });

  it('leaves out the ungrouped section when every category has a group', () => {
    expect(
      buildGroupedTree(tree, list(false)).map((s) => s.group?.id ?? null)
    ).toEqual(['g1', 'g2']);
  });

  it('keeps a matching group whole', () => {
    const sections = buildGroupedTree(tree, list(true));
    expect(filterGroupedTree(sections, 'groc')).toEqual([sections[0]]);
  });

  it('keeps only matching categories of a group whose name does not match', () => {
    const sections = buildGroupedTree(tree, list(true));
    expect(filterGroupedTree(sections, 'chee')).toEqual([
      {
        group: groceries,
        categories: [
          { id: 'c1', name: 'Dairy', subs: [{ id: 's1', name: 'Cheese' }] },
        ],
      },
    ]);
    expect(filterGroupedTree(sections, 'zzz')).toEqual([]);
  });
});
