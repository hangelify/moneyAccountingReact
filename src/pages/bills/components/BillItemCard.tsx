import type { ReactElement } from 'react';
import { AlertTriangle, Info, Trash2 } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { DecimalInput } from '@/components/common/DecimalInput';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from '@/components/ui/tooltip';
import type { BillEditItem } from '@/types/bills';
import { lineField, type BillEditError } from '../billEditErrors';
import { FieldInput } from './FieldInput';
import { LinePriceInput } from './LinePriceInput';
import { UnitSelect } from './UnitSelect';
import { useBillFields } from './useBillFields';
import { LineCategoryField } from './LineCategoryField';

interface BillItemCardProps {
  item: BillEditItem;
  index: number;
  onChange: (patch: Partial<BillEditItem>) => void;
  onDelete?: () => void;
  errors?: BillEditError[];
}

export function BillItemCard({
  item,
  index,
  onChange,
  onDelete,
  errors = [],
}: BillItemCardProps): ReactElement {
  const { t } = useTranslation('bills');
  const field = useBillFields(errors);
  const cols = t('review.items.columns', { returnObjects: true }) as Record<
    string,
    string
  >;

  return (
    <div className="relative rounded-md border p-3 space-y-2">
      {onDelete && (
        <button
          type="button"
          aria-label={t('review.items.deleteAria')}
          className="absolute right-2 top-2 text-muted-foreground hover:text-destructive"
          onClick={onDelete}
        >
          <Trash2 className="h-4 w-4" />
        </button>
      )}
      <div className="space-y-1">
        <Label htmlFor={`item-${index}-name`}>{cols.name}</Label>
        <FieldInput
          {...field(lineField(index, 'name'))}
          id={`item-${index}-name`}
          data-row-name={index}
          value={item.name}
          onChange={(e) => onChange({ name: e.target.value })}
        />
      </div>
      <div className="grid grid-cols-2 gap-2">
        <div className="space-y-1">
          <Label htmlFor={`item-${index}-qty`}>{cols.quantity}</Label>
          <DecimalInput
            {...field(lineField(index, 'quantity'))}
            id={`item-${index}-qty`}
            value={item.quantity}
            onValueChange={(quantity) => onChange({ quantity })}
            missingMessage={t('review.missing.quantity')}
          />
        </div>
        <div className="space-y-1">
          <Label htmlFor={`item-${index}-unit`}>{cols.unit}</Label>
          <UnitSelect
            id={`item-${index}-unit`}
            value={item.unit}
            onChange={(unit) => onChange({ unit })}
          />
        </div>
      </div>
      <div className="space-y-1">
        <Label htmlFor={`item-${index}-price`}>{cols.finalPrice}</Label>
        <div className="flex items-start gap-2">
          <div className="min-w-0 flex-1">
            <LinePriceInput
              {...field(lineField(index, 'final_price'))}
              id={`item-${index}-price`}
              data-testid={`item-final-price-${index}`}
              value={item.final_price}
              onValueChange={(final_price) => onChange({ final_price })}
            />
          </div>
          {/* An iPhone's decimal keypad has no minus. */}
          <Button
            type="button"
            variant="outline"
            size="icon"
            aria-label={t('review.items.changeSign')}
            disabled={!item.final_price}
            onClick={() => onChange({ final_price: -(item.final_price ?? 0) })}
          >
            ±
          </Button>
        </div>
      </div>
      {item.unit === 'kg' && (
        <div className="grid grid-cols-2 gap-2">
          <div className="space-y-1">
            <Label htmlFor={`item-${index}-weight`}>{cols.weightKg}</Label>
            <DecimalInput
              id={`item-${index}-weight`}
              value={item.weight_kg}
              onValueChange={(weight_kg) => onChange({ weight_kg })}
            />
          </div>
          <div className="space-y-1">
            <Label htmlFor={`item-${index}-ppk`}>{cols.pricePerKg}</Label>
            <DecimalInput
              id={`item-${index}-ppk`}
              value={item.price_per_kg}
              onValueChange={(price_per_kg) => onChange({ price_per_kg })}
            />
          </div>
        </div>
      )}
      <div className="flex items-start gap-1.5 text-sm text-muted-foreground">
        {item.category_confidence < 0.5 &&
          (item.sub_category || item.category) && (
            <AlertTriangle
              className="mt-2 h-4 w-4 shrink-0 text-warning"
              aria-label={t('review.items.lowConfidence')}
            />
          )}
        <div className="flex-1">
          <Label htmlFor={`item-${index}-cat`}>{cols.category}</Label>
          <LineCategoryField
            id={`item-${index}-cat`}
            ariaLabel={cols.category}
            item={item}
            onChange={onChange}
          />
        </div>
        {item.category_reasoning && (
          <Tooltip>
            <TooltipTrigger asChild>
              <button
                type="button"
                className="mt-7 text-muted-foreground"
                aria-label={t('review.items.categoryReasoningHeading')}
              >
                <Info className="h-4 w-4" />
              </button>
            </TooltipTrigger>
            <TooltipContent>{item.category_reasoning}</TooltipContent>
          </Tooltip>
        )}
      </div>
    </div>
  );
}
