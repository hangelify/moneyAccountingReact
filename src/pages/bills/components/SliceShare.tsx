import type { ReactElement } from 'react';
import { useTranslation } from 'react-i18next';
import type { BillResponseDto } from '@/types/bills';
import { formatAmount } from '@/lib/format';
import { cn } from '@/lib/utils';
import type { SliceRows } from '../listSlice';

export interface SliceShareProps {
  // The slice's name: a category or "outside limits".
  label: string;
  // null when the bill has no exchange rate.
  amount: number | null;
  currency: string;
  className?: string;
}

/** "of which Food €12.50": the slice's part of one bill. */
export function SliceShare({
  label,
  amount,
  currency,
  className,
}: SliceShareProps): ReactElement | null {
  const { t, i18n } = useTranslation('bills');
  if (amount === null) return null;
  return (
    <span className={cn('text-muted-foreground', className)}>
      {t('category.share', {
        name: label,
        amount: formatAmount(amount, currency, i18n.language),
      })}
    </span>
  );
}

/** A bill's share on a sliced list; nothing on other lists. */
export function BillSliceShare({
  bill,
  slice,
  className,
}: {
  bill: BillResponseDto;
  slice: SliceRows | undefined;
  className: string;
}): ReactElement | null {
  const { t } = useTranslation('bills');
  if (!slice) return null;
  return (
    <SliceShare
      label={
        slice.categoryName ??
        t(slice.noCategory ? 'group.noCategory' : 'outsideLimits.label')
      }
      amount={slice.amount(bill)}
      currency={slice.currency}
      className={className}
    />
  );
}
