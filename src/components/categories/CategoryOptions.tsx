import type { ReactElement } from 'react';
import { useTranslation } from 'react-i18next';
import {
  filterGroupedTree,
  filterTree,
  type CategoryNode,
  type GroupSection,
} from '@/hooks/categoryTree';
import { formatLineCategory } from '@/lib/lineCategory';
import { CommandEmpty } from '@/components/ui/command';
import type { RecentCategory } from '@/types/categories';
import type { CategoryValue } from './categoryValue';
import { CategoryOptionRow } from './CategoryOptionRow';
import { CategoryTreeOptions } from './CategoryTreeOptions';
import { NONE, recentValue, rowKey } from './categoryValue';

interface CategoryOptionsProps {
  query: string;
  tree: CategoryNode[];
  /** The tree under groups; null lists the plain tree. */
  sections: GroupSection[] | null;
  recent: RecentCategory[] | undefined;
  current: string;
  onPick: (next: CategoryValue) => void;
}

const HEADING = 'px-2 py-1.5 text-xs font-medium text-muted-foreground';

/** The picker's options: recent, "no category", then the tree. */
export function CategoryOptions({
  query,
  tree,
  sections,
  recent,
  current,
  onPick,
}: CategoryOptionsProps): ReactElement {
  const { t } = useTranslation('bills');
  const withGroups = sections !== null;
  const extra = withGroups ? { group: null } : {};
  const tail = { withGroups, current, onPick };
  return (
    <>
      <CommandEmpty>{t('review.items.categoryEmpty')}</CommandEmpty>
      {!query && recent && recent.length > 0 && (
        <>
          <div className={HEADING}>{t('review.items.categoryRecent')}</div>
          {recent.map((r) => {
            const next = { ...extra, ...recentValue(r) };
            const key = `r:${rowKey(next)}`;
            return (
              <CategoryOptionRow
                key={key}
                optionKey={key}
                text={formatLineCategory(next) ?? ''}
                className="font-semibold"
                current={current}
                onSelect={() => onPick(next)}
              />
            );
          })}
        </>
      )}
      {!query.trim() && (
        <CategoryOptionRow
          optionKey={NONE}
          text={t('review.items.categoryNone')}
          className="font-semibold"
          current={current}
          onSelect={() =>
            onPick({ ...extra, category: null, sub_category: null })
          }
        />
      )}
      {sections ? (
        filterGroupedTree(sections, query).map(({ group, categories }) => (
          <div key={group?.id ?? 'ungrouped'}>
            {group ? (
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
              <div className={HEADING}>{t('review.items.ungrouped')}</div>
            )}
            <CategoryTreeOptions nodes={categories} nested {...tail} />
          </div>
        ))
      ) : (
        <CategoryTreeOptions
          nodes={filterTree(tree, query)}
          nested={false}
          {...tail}
        />
      )}
    </>
  );
}
