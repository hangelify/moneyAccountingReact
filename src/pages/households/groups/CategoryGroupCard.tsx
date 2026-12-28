import { useId, type ReactElement, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { cn } from '@/lib/utils';
import type { CategoryRef } from '@/types/categoryGroups';
import type { CardDrag } from './useCategoryDrag';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';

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
    <Card
      asChild
      padding="none"
      className="data-[drag-over]:ring-2 data-[drag-over]:ring-primary"
    >
      <section
        aria-labelledby={titleId}
        data-drag-over={drag?.over ? '' : undefined}
        {...drag?.card}
      >
        <CardHeader>
          <CardTitle id={titleId} className="min-w-0 break-words">
            {title}
          </CardTitle>
          <div className="flex shrink-0 items-center gap-1">
            <span className="text-sm text-muted-foreground">
              <span aria-hidden="true">{categories.length}</span>
              <span className="sr-only">
                {t('count', { count: categories.length })}
              </span>
            </span>
            {actions}
          </div>
        </CardHeader>
        {categories.length === 0 ? (
          <CardContent className="py-3 text-sm text-muted-foreground">
            {t('emptyGroup')}
          </CardContent>
        ) : (
          <CardContent asChild>
            <ul>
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
          </CardContent>
        )}
      </section>
    </Card>
  );
}
