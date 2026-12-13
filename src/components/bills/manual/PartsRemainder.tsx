import type { ReactElement } from 'react';
import { useFormContext, useWatch } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import type { Currency } from '@/const/currency';
import { formatAmount } from '@/lib/format';
import { cn } from '@/lib/utils';
import { fieldId, rowError, rowPath } from './manualFocus';
import { remainderCents } from './manualParts';
import type { ManualForm } from './manualRow';

/** "Left to split: €43.00" under a split row, and the parts' sum error. */
export function PartsRemainder({
  index,
  householdCurrency,
}: {
  index: number;
  householdCurrency: Currency;
}): ReactElement {
  const { t, i18n } = useTranslation('bills');
  const { control, formState } = useFormContext<ManualForm>();
  const amount = useWatch({ control, name: rowPath(index, 'amount') });
  const parts = useWatch({ control, name: rowPath(index, 'parts') });
  const currency = useWatch({ control, name: rowPath(index, 'currency') });
  const left = remainderCents({ amount, parts } as ManualForm['rows'][number]);
  const error = rowError(formState.errors, index, 'parts');
  const money = (cents: number): string =>
    formatAmount(
      Math.abs(cents) / 100,
      currency ?? householdCurrency,
      i18n.language
    );
  return (
    <div aria-live="polite" className="text-sm">
      {left !== null && (
        <p
          className={cn(
            left === 0 ? 'text-muted-foreground' : 'text-destructive'
          )}
        >
          {left < 0
            ? t('manual.over', { amount: money(left) })
            : t('manual.remaining', { amount: money(left) })}
        </p>
      )}
      {error !== undefined && (
        <p
          id={`${fieldId(index, 'parts')}-error`}
          className="text-xs text-destructive"
        >
          {t(error, { defaultValue: error })}
        </p>
      )}
    </div>
  );
}
