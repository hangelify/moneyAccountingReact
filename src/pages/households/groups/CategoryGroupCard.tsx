import { useId, type ReactElement, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import type { CategoryRef } from '@/types/categoryGroups';

interface CategoryGroupCardProps {
  title: string;
  categories: CategoryRef[];
  /** Right of the count, e.g. the menu of the group. */
  actions?: ReactNode;
  /** At the right end of a category's row, e.g. its menu. */
  renderActions?: (category: CategoryRef) => ReactNode;
}

/** A group (or "No group") with the categories in it. */
export function CategoryGroupCard({
  title,
  categories,
  actions,
  renderActions,
}: CategoryGroupCardProps): ReactElement {
  const { t } = useTranslation('categoryGroups');
  const titleId = useId();
  return (
    <section aria-labelledby={titleId} className="rounded-lg border bg-card">
      <div className="flex items-center justify-between gap-3 border-b px-4 py-3">
        <h2 id={titleId} className="min-w-0 break-words font-semibold">
          {title}
        </h2>
        <div className="flex shrink-0 items-center gap-1">
          <span className="text-sm text-muted-foreground">
            <span aria-hidden="true">{categories.length}</span>
            <span className="sr-only">
              {t('count', { count: categories.length })}
            </span>
          </span>
          {actions}
        </div>
      </div>
      {categories.length === 0 ? (
        <p className="px-4 py-3 text-sm text-muted-foreground">
          {t('emptyGroup')}
        </p>
      ) : (
        <ul className="px-4">
          {categories.map((category) => (
            <li
              key={category.id}
              className="flex min-h-10 items-center justify-between gap-3 break-words border-b text-sm last:border-b-0"
            >
              <span className="min-w-0 py-2">{category.name}</span>
              {renderActions?.(category)}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
