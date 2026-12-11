import { useId, type ReactElement } from 'react';
import { useTranslation } from 'react-i18next';
import type { CategoryRef } from '@/types/categoryGroups';

interface CategoryGroupCardProps {
  title: string;
  categories: CategoryRef[];
}

/** A group (or "No group") with the categories in it. */
export function CategoryGroupCard({
  title,
  categories,
}: CategoryGroupCardProps): ReactElement {
  const { t } = useTranslation('categoryGroups');
  const titleId = useId();
  return (
    <section aria-labelledby={titleId} className="rounded-lg border bg-card">
      <div className="flex items-baseline justify-between gap-3 border-b px-4 py-3">
        <h2 id={titleId} className="min-w-0 break-words font-semibold">
          {title}
        </h2>
        <span className="shrink-0 text-sm text-muted-foreground">
          <span aria-hidden="true">{categories.length}</span>
          <span className="sr-only">
            {t('count', { count: categories.length })}
          </span>
        </span>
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
              className="break-words border-b py-2 text-sm last:border-b-0"
            >
              {category.name}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
