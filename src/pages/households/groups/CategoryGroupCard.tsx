import { useId, type ReactElement, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { cn } from '@/lib/utils';
import type { CategoryRef } from '@/types/categoryGroups';
import type { CardDrag } from './useCategoryDrag';

interface CategoryGroupCardProps {
  title: string;
  categories: CategoryRef[];
  /** Right of the count, e.g. the menu of the group. */
  actions?: ReactNode;
  /** At the right end of a category's row, e.g. its menu. */
  renderActions?: (category: CategoryRef) => ReactNode;
  /** Undefined when categories can't be dragged here. */
  drag?: CardDrag | undefined;
}

/** A group (or "No group") with the categories in it. */
export function CategoryGroupCard({
  title,
  categories,
  actions,
  renderActions,
  drag,
}: CategoryGroupCardProps): ReactElement {
  const { t } = useTranslation('categoryGroups');
  const titleId = useId();
  return (
    <section
      aria-labelledby={titleId}
      data-drag-over={drag?.over ? '' : undefined}
      className="rounded-lg border bg-card data-[drag-over]:ring-2 data-[drag-over]:ring-primary"
      {...drag?.card}
    >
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
              draggable={drag?.enabled}
              className={cn(
                'flex min-h-10 items-center justify-between gap-3 break-words border-b text-sm last:border-b-0',
                drag?.enabled && 'cursor-grab'
              )}
              {...drag?.row(category)}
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
