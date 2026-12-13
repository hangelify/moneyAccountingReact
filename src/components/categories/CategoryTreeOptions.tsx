import type { ReactElement } from 'react';
import type { CategoryNode } from '@/hooks/categoryTree';
import type { CategoryValue } from './categoryValue';
import { CategoryOptionRow } from './CategoryOptionRow';

interface CategoryTreeOptionsProps {
  nodes: CategoryNode[];
  /** Under a group: categories indented once, sub-categories twice. */
  nested: boolean;
  /** With groups, a picked category carries `group: null`. */
  withGroups: boolean;
  current: string;
  onPick: (next: CategoryValue) => void;
}

/** Categories and their sub-categories as picker options. */
export function CategoryTreeOptions({
  nodes,
  nested,
  withGroups,
  current,
  onPick,
}: CategoryTreeOptionsProps): ReactElement {
  const extra = withGroups ? { group: null } : {};
  return (
    <>
      {nodes.map((node) => {
        const category = { id: node.id, name: node.name };
        return (
          <div key={node.id}>
            <CategoryOptionRow
              optionKey={`c:${node.id}`}
              text={node.name}
              className={nested ? 'pl-6' : 'font-semibold'}
              current={current}
              onSelect={() =>
                onPick({ ...extra, category, sub_category: null })
              }
            />
            {node.subs.map((sub) => (
              <CategoryOptionRow
                key={sub.id}
                optionKey={`s:${sub.id}`}
                text={sub.name}
                className={nested ? 'pl-10' : 'pl-6'}
                current={current}
                onSelect={() =>
                  onPick({
                    ...extra,
                    category,
                    sub_category: {
                      id: sub.id,
                      name: sub.name,
                      category_name: node.name,
                    },
                  })
                }
              />
            ))}
          </div>
        );
      })}
    </>
  );
}
