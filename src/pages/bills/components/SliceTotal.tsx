import type { ReactElement } from 'react';
import { useTranslation } from 'react-i18next';
import { cn } from '@/lib/utils';

export interface SliceTotalProps {
  // The slice's total over every page, already worded.
  text: string;
  unconvertedLines: number;
  // A placeholder from the previous query is shown.
  stale: boolean;
}

/** The slice's spending over every page of the filtered list. */
export function SliceTotal({
  text,
  unconvertedLines,
  stale,
}: SliceTotalProps): ReactElement {
  const { t } = useTranslation('bills');
  return (
    <div className={cn('flex flex-col gap-0.5', stale && 'opacity-60')}>
      <p className="font-medium">{text}</p>
      {unconvertedLines > 0 && (
        <p className="text-sm text-muted-foreground">
          {t('category.unconverted', { count: unconvertedLines })}
        </p>
      )}
    </div>
  );
}
