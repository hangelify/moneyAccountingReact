import type { ReactElement } from 'react';
import { useTranslation } from 'react-i18next';
import { formatAmount } from '@/lib/format';

export interface CategoryTotalProps {
  name: string;
  total: number;
  currency: string;
  unconvertedLines: number;
}

/** The category's spending over every page of the filtered list. */
export function CategoryTotal({
  name,
  total,
  currency,
  unconvertedLines,
}: CategoryTotalProps): ReactElement {
  const { t, i18n } = useTranslation('bills');
  return (
    <div className="flex flex-col gap-0.5">
      <p className="font-medium">
        {t('category.total', {
          name,
          amount: formatAmount(total, currency, i18n.language),
        })}
      </p>
      {unconvertedLines > 0 && (
        <p className="text-sm text-muted-foreground">
          {t('category.unconverted', { count: unconvertedLines })}
        </p>
      )}
    </div>
  );
}
