import type { ReactElement } from 'react';
import { useTranslation } from 'react-i18next';
import { DecimalInput } from '@/components/common/DecimalInput';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { CurrencySelect } from '@/components/currency/CurrencySelect';
import { CURRENCY } from '@/const/currency';
import type { BillEdits } from '@/types/bills';
import type { BillEditError } from '../billEditErrors';
import { FieldInput } from './FieldInput';
import { ReceiptFields } from './ReceiptFields';
import { useBillFields } from './useBillFields';

interface BillReviewFieldsProps {
  edits: Pick<
    BillEdits,
    | 'market_name'
    | 'bill_date'
    | 'currency'
    | 'total_amount'
    | 'fiscal_register_id'
    | 'fiscal_receipt_number'
    | 'purchase_time'
  >;
  onChange: (patch: Partial<BillEdits>) => void;
  marketHint?: string;
  errors?: BillEditError[];
}

export function BillReviewFields({
  edits,
  onChange,
  marketHint,
  errors = [],
}: BillReviewFieldsProps): ReactElement {
  const { t } = useTranslation('bills');
  const field = useBillFields(errors);
  return (
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
      <div className="space-y-1.5">
        <Label htmlFor="market_name">{t('review.fields.marketName')}</Label>
        <Input
          id="market_name"
          value={edits.market_name}
          onChange={(e) => onChange({ market_name: e.target.value })}
        />
        {marketHint && (
          <p className="text-xs text-muted-foreground">{marketHint}</p>
        )}
      </div>
      <div className="space-y-1.5">
        <Label htmlFor="bill_date">{t('review.fields.billDate')}</Label>
        <FieldInput
          {...field('bill_date')}
          id="bill_date"
          type="date"
          value={edits.bill_date}
          onChange={(e) => onChange({ bill_date: e.target.value })}
        />
      </div>
      <div className="space-y-1.5">
        <Label htmlFor="currency">{t('review.fields.currency')}</Label>
        <CurrencySelect
          id="currency"
          emptyLabel="—"
          value={edits.currency in CURRENCY ? edits.currency : null}
          onChange={(c) => onChange({ currency: c ?? '' })}
        />
      </div>
      <div className="space-y-1.5">
        <Label htmlFor="total_amount">{t('review.fields.totalAmount')}</Label>
        <DecimalInput
          {...field('total_amount')}
          id="total_amount"
          value={edits.total_amount}
          onValueChange={(total_amount) => onChange({ total_amount })}
          missingMessage={t('review.missing.amount')}
        />
      </div>
      <ReceiptFields edits={edits} onChange={onChange} errors={errors} />
    </div>
  );
}
