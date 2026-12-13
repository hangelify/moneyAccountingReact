import type { CategoryResponse, SubCategoryResponse } from '@/types/categories';
import type { CategoryGroupList, CategoryRef } from '@/types/categoryGroups';

export interface CategoryNode {
  id: string;
  name: string;
  subs: { id: string; name: string }[];
}

const byName = (a: { name: string }, b: { name: string }): number =>
  a.name.localeCompare(b.name);

/**
 * Categories with their sub-categories, both sorted by name. A category with
 * no sub-categories is kept; a sub-category whose category isn't listed is
 * dropped.
 */
export function buildCategoryTree(
  categories: CategoryResponse[],
  subCategories: SubCategoryResponse[]
): CategoryNode[] {
  const nodes = new Map<string, CategoryNode>(
    categories.map((c) => [c.id, { id: c.id, name: c.name, subs: [] }])
  );
  for (const sc of subCategories) {
    nodes.get(sc.category_id)?.subs.push({ id: sc.id, name: sc.name });
  }
  const tree = [...nodes.values()].sort(byName);
  for (const node of tree) node.subs.sort(byName);
  return tree;
}

/**
 * A matching category keeps all its sub-categories; otherwise a category
 * keeps only the sub-categories that match, and is dropped without any.
 */
export function filterTree(
  tree: CategoryNode[],
  query: string
): CategoryNode[] {
  const q = query.trim().toLowerCase();
  if (!q) return tree;
  const matches = (name: string): boolean => name.toLowerCase().includes(q);
  return tree.flatMap((node) => {
    if (matches(node.name)) return [node];
    const subs = node.subs.filter((s) => matches(s.name));
    return subs.length ? [{ ...node, subs }] : [];
  });
}

/** A group and its categories; `group: null` holds the ungrouped ones. */
export interface GroupSection {
  group: CategoryRef | null;
  categories: CategoryNode[];
}

/**
 * The tree under the budget's groups, in the groups' order and each group's
 * category order, then a section of the categories in no group (if any).
 * A group with no categories is kept: it can be picked on its own.
 */
export function buildGroupedTree(
  tree: CategoryNode[],
  list: CategoryGroupList
): GroupSection[] {
  const byId = new Map(tree.map((node) => [node.id, node]));
  const grouped = new Set<string>();
  const sections: GroupSection[] = list.groups.map((g) => ({
    group: { id: g.id, name: g.name },
    categories: g.categories.flatMap((c) => {
      const node = byId.get(c.id);
      if (!node) return [];
      grouped.add(c.id);
      return [node];
    }),
  }));
  const rest = tree.filter((node) => !grouped.has(node.id));
  return rest.length
    ? [...sections, { group: null, categories: rest }]
    : sections;
}

/** A matching group keeps all its categories; otherwise as `filterTree`. */
export function filterGroupedTree(
  sections: GroupSection[],
  query: string
): GroupSection[] {
  const q = query.trim().toLowerCase();
  if (!q) return sections;
  return sections.flatMap((section) => {
    if (section.group?.name.toLowerCase().includes(q)) return [section];
    const categories = filterTree(section.categories, q);
    return categories.length ? [{ ...section, categories }] : [];
  });
}
