import { useTranslation } from 'react-i18next';
import type { TFunction } from 'i18next';
import type { BillEditItem } from '@/types/bills';
import { lineField, type BillEditError } from '../billEditErrors';
import { useBillFields } from './useBillFields';

/** A bill line as a table row or a phone card. */
export interface BillItemProps {
  item: BillEditItem;
  index: number;
  onChange: (patch: Partial<BillEditItem>) => void;
  onDelete?: () => void;
  errors?: BillEditError[];
}

const NO_ERRORS: BillEditError[] = [];

/** The labels and error props of a line's fields. */
export function useBillItem(
  index: number,
  errors: BillEditError[] = NO_ERRORS
): {
  t: TFunction<'bills'>;
  cols: Record<string, string>;
  field: (
    name: Parameters<typeof lineField>[1]
  ) => ReturnType<ReturnType<typeof useBillFields>>;
} {
  const { t } = useTranslation('bills');
  const field = useBillFields(errors);
  return {
    t,
    cols: t('review.items.columns', { returnObjects: true }) as Record<
      string,
      string
    >,
    field: (name) => field(lineField(index, name)),
  };
}
