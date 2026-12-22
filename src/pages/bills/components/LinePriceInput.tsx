import type { ReactElement } from 'react';
import { useTranslation } from 'react-i18next';
import {
  DecimalInput,
  type DecimalInputProps,
} from '@/components/common/DecimalInput';

type LinePriceInputProps = Omit<
  DecimalInputProps,
  'allowNegative' | 'hint' | 'missingMessage'
>;

/**
 * A line's price: negative for a discount, zero for a part of a set. Zero is
 * also what the server puts for a price it couldn't accept, hence the hint.
 */
export function LinePriceInput(props: LinePriceInputProps): ReactElement {
  const { t } = useTranslation('bills');
  const { value } = props;
  // Rounded as it is sent.
  const isZero = value !== null && Math.round(value * 100) === 0;
  return (
    <DecimalInput
      {...props}
      allowNegative
      missingMessage={t('review.missing.amount')}
      hint={isZero ? t('review.items.zeroPrice') : undefined}
    />
  );
}
