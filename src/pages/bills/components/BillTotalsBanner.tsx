import type { ReactElement } from 'react';
import { AlertTriangle } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Alert, AlertTitle } from '@/components/ui/alert';
import type { BillDetailResponseDto } from '@/types/bills';

interface BillTotalsBannerProps {
  items: { final_price: number | null }[];
  // Null while the total field is empty; its own error covers that.
  totalAmount: number | null;
  currency: string;
}

const TOLERANCE = 0.01;

function formatNumber(n: number): string {
  return n.toFixed(2);
}

function formatSigned(n: number): string {
  return (n > 0 ? '+' : '') + formatNumber(n);
}

export function BillTotalsBanner({
  items,
  totalAmount,
  currency,
}: BillTotalsBannerProps): ReactElement | null {
  const { t } = useTranslation('bills');
  if (totalAmount === null) return null;
  const sum = items.reduce((a, i) => a + (i.final_price ?? 0), 0);
  const diff = sum - totalAmount;
  if (Math.abs(diff) <= TOLERANCE) return null;

  return (
    <Alert variant="warning" icon={<AlertTriangle />}>
      <div className="flex flex-col gap-1 sm:flex-row sm:items-center sm:gap-3">
        <AlertTitle>{t('review.items.totalsMismatch.heading')}</AlertTitle>
        <span>
          {t('review.items.totalsMismatch.itemsSum', {
            value: formatNumber(sum),
            currency,
          })}
        </span>
        <span>
          {t('review.items.totalsMismatch.headerTotal', {
            value: formatNumber(totalAmount),
            currency,
          })}
        </span>
        <span>
          {t('review.items.totalsMismatch.difference', {
            value: formatSigned(diff),
            currency,
          })}
        </span>
      </div>
    </Alert>
  );
}

// The same warning for a saved bill.
export function SavedBillTotalsBanner({
  bill,
}: {
  bill: Pick<BillDetailResponseDto, 'items' | 'total_amount' | 'currency'>;
}): ReactElement | null {
  return (
    <BillTotalsBanner
      items={bill.items.map((item) => ({ final_price: item.amount }))}
      totalAmount={bill.total_amount}
      currency={bill.currency ?? ''}
    />
  );
}
