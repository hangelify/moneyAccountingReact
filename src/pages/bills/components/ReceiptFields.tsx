import type { ReactElement } from 'react';
import { useTranslation } from 'react-i18next';
import { Label } from '@/components/ui/label';
import type { BillEdits } from '@/types/bills';
import type { BillEditError } from '../billEditErrors';
import { FieldInput } from './FieldInput';
import { useBillFields } from './useBillFields';

interface ReceiptFieldsProps {
  edits: Pick<
    BillEdits,
    'fiscal_register_id' | 'fiscal_receipt_number' | 'purchase_time'
  >;
  onChange: (patch: Partial<BillEdits>) => void;
  errors: BillEditError[];
}

/** What identifies the printed receipt; cells of the bill fields' grid. */
export function ReceiptFields({
  edits,
  onChange,
  errors,
}: ReceiptFieldsProps): ReactElement {
  const { t } = useTranslation('bills');
  const field = useBillFields(errors);
  return (
    <>
      <div className="space-y-1.5">
        <Label htmlFor="fiscal_register_id">
          {t('duplicates.receipt.registerId')}
        </Label>
        <FieldInput
          {...field('fiscal_register_id')}
          id="fiscal_register_id"
          maxLength={64}
          value={edits.fiscal_register_id}
          onChange={(e) => onChange({ fiscal_register_id: e.target.value })}
        />
      </div>
      <div className="space-y-1.5">
        <Label htmlFor="fiscal_receipt_number">
          {t('duplicates.receipt.number')}
        </Label>
        <FieldInput
          {...field('fiscal_receipt_number')}
          id="fiscal_receipt_number"
          maxLength={64}
          value={edits.fiscal_receipt_number}
          onChange={(e) => onChange({ fiscal_receipt_number: e.target.value })}
        />
      </div>
      <div className="space-y-1.5">
        <Label htmlFor="purchase_time">{t('duplicates.receipt.time')}</Label>
        <FieldInput
          {...field('purchase_time')}
          id="purchase_time"
          type="time"
          value={edits.purchase_time}
          onChange={(e) => onChange({ purchase_time: e.target.value })}
        />
      </div>
    </>
  );
}
