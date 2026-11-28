import type { ReactElement } from 'react';
import { useTranslation } from 'react-i18next';
import { categoryAmount, type ListCategory } from '@/types/billsByCategory';
import type { BillResponseDto } from '@/types/bills';
import { formatAmount } from '@/lib/format';
import { cn } from '@/lib/utils';

export interface CategoryShareProps {
  name: string;
  // null when the bill has no exchange rate.
  amount: number | null;
  currency: string;
  className?: string;
}

/** "of which Food €12.50": the category's part of one bill. */
export function CategoryShare({
  name,
  amount,
  currency,
  className,
}: CategoryShareProps): ReactElement | null {
  const { t, i18n } = useTranslation('bills');
  if (amount === null) return null;
  return (
    <span className={cn('text-muted-foreground', className)}>
      {t('category.share', {
        name,
        amount: formatAmount(amount, currency, i18n.language),
      })}
    </span>
  );
}

/** A bill's share on the by-category list; nothing on other lists. */
export function BillCategoryShare({
  bill,
  category,
  className,
}: {
  bill: BillResponseDto;
  category: ListCategory | undefined;
  className: string;
}): ReactElement | null {
  if (!category) return null;
  return (
    <CategoryShare
      name={category.name}
      amount={categoryAmount(bill)}
      currency={category.currency}
      className={className}
    />
  );
}
