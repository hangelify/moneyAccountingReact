import type { ReactElement } from 'react';
import { useTranslation } from 'react-i18next';
import { filterGroupedTree, type GroupSection } from '@/hooks/categoryTree';
import { CategoryOptionRow } from './CategoryOptionRow';
import { CategoryTreeOptions } from './CategoryTreeOptions';
import type { CategoryValue } from './categoryValue';

export const OPTIONS_HEADING =
  'px-2 py-1.5 text-xs font-medium text-muted-foreground';

interface GroupedOptionsProps {
  sections: GroupSection[];
  query: string;
  current: string;
  onPick: (next: CategoryValue) => void;
}

/** Groups with their categories, then the ungrouped ones, as options. */
export function GroupedOptions({
  sections,
  query,
  current,
  onPick,
}: GroupedOptionsProps): ReactElement {
  const { t } = useTranslation('bills');
  const q = query.trim().toLowerCase();
  // A group is an option unless the search found only its categories: then
  // it's a heading, so Enter picks the first match, not the group.
  const pickable = (name: string): boolean =>
    !q || name.toLowerCase().includes(q);
  return (
    <>
      {filterGroupedTree(sections, query).map(({ group, categories }) => (
        <div key={group?.id ?? 'ungrouped'}>
          {group && pickable(group.name) ? (
            <CategoryOptionRow
              optionKey={`g:${group.id}`}
              text={group.name}
              className="font-semibold"
              current={current}
              onSelect={() =>
                onPick({ group, category: null, sub_category: null })
              }
            />
          ) : (
            <div className={OPTIONS_HEADING}>
              {group ? group.name : t('review.items.ungrouped')}
            </div>
          )}
          <CategoryTreeOptions
            nodes={categories}
            nested
            withGroups
            current={current}
            onPick={onPick}
          />
        </div>
      ))}
    </>
  );
}
