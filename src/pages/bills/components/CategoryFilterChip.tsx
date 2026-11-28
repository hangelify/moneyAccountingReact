import type { ReactElement } from 'react';
import { useTranslation } from 'react-i18next';
import { X } from 'lucide-react';

export interface CategoryFilterChipProps {
  // null while the category is unknown (still loading or unavailable).
  name: string | null;
  // The category is not in this budget (404).
  unavailable: boolean;
  onRemove: () => void;
}

/** The category filter set by a link from the limits report. */
export function CategoryFilterChip({
  name,
  unavailable,
  onRemove,
}: CategoryFilterChipProps): ReactElement {
  const { t } = useTranslation('bills');
  const label = unavailable
    ? t('category.unavailable')
    : t('category.chip', { name: name ?? '…' });
  return (
    <span className="inline-flex w-fit items-center gap-1 rounded-full border bg-card py-0.5 pl-3 pr-1 text-sm">
      {label}
      <button
        type="button"
        aria-label={t('category.remove')}
        onClick={onRemove}
        className="rounded-full p-1 text-muted-foreground outline-none hover:bg-accent focus-visible:ring-2 focus-visible:ring-ring"
      >
        <X className="h-3.5 w-3.5" aria-hidden />
      </button>
    </span>
  );
}
