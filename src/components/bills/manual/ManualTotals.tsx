import type { ReactElement } from 'react';
import { useTranslation } from 'react-i18next';
import type { Currency } from '@/const/currency';
import { formatAmount } from '@/lib/format';
import { sumByCurrency } from './manualPayload';
import type { ManualRow } from './manualRow';

/** "Total: €4.50 · MDL 120.00" over the rows' valid amounts. */
export function ManualTotals({
  rows,
  householdCurrency,
}: {
  rows: ManualRow[];
  householdCurrency: Currency;
}): ReactElement | null {
  const { t, i18n } = useTranslation('bills');
  const totals = sumByCurrency(rows, householdCurrency);
  if (totals.length === 0) return null;
  const amounts = totals
    .map((x) => formatAmount(x.amount, x.currency, i18n.language))
    .join(' · ');
  return (
    <p className="text-sm font-medium" aria-live="polite">
      {t('manual.total', { amounts })}
    </p>
  );
}
