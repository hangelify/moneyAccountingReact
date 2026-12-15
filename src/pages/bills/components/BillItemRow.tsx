import type { ReactElement } from 'react';
import { AlertTriangle, Trash2 } from 'lucide-react';
import { DecimalInput } from '@/components/common/DecimalInput';
import { TableCell, TableRow } from '@/components/ui/table';
import { CategoryReasoning } from './CategoryReasoning';
import { FieldInput } from './FieldInput';
import { LinePriceInput } from './LinePriceInput';
import { UnitSelect } from './UnitSelect';
import { useBillItem, type BillItemProps } from './useBillItem';
import { LineCategoryField } from './LineCategoryField';

export function BillItemRow({
  item,
  index,
  onChange,
  onDelete,
  errors,
}: BillItemProps): ReactElement {
  const { t, cols, field } = useBillItem(index, errors);
  return (
    <TableRow>
      <TableCell>
        <FieldInput
          {...field('name')}
          overflowText={item.name}
          data-row-name={index}
          value={item.name}
          onChange={(e) => onChange({ name: e.target.value })}
        />
      </TableCell>
      <TableCell>
        <DecimalInput
          {...field('quantity')}
          aria-label={cols.quantity}
          value={item.quantity}
          onValueChange={(quantity) => onChange({ quantity })}
          missingMessage={t('review.missing.quantity')}
        />
      </TableCell>
      <TableCell>
        <UnitSelect
          className="px-2"
          value={item.unit}
          onChange={(unit) => onChange({ unit })}
        />
      </TableCell>
      <TableCell>
        <DecimalInput
          {...field('weight_kg')}
          aria-label={cols.weightKg}
          disabled={item.unit !== 'kg'}
          value={item.weight_kg}
          onValueChange={(weight_kg) => onChange({ weight_kg })}
        />
      </TableCell>
      <TableCell>
        <DecimalInput
          aria-label={cols.pricePerKg}
          disabled={item.unit !== 'kg'}
          value={item.price_per_kg}
          onValueChange={(price_per_kg) => onChange({ price_per_kg })}
        />
      </TableCell>
      <TableCell>
        <LinePriceInput
          {...field('final_price')}
          aria-label={cols.finalPrice}
          data-testid={`item-final-price-${index}`}
          value={item.final_price}
          onValueChange={(final_price) => onChange({ final_price })}
        />
      </TableCell>
      <TableCell className="text-muted-foreground">
        <div className="flex items-center gap-1.5">
          {item.category_confidence < 0.5 &&
            (item.sub_category || item.category) && (
              <AlertTriangle
                className="h-4 w-4 text-warning"
                aria-label={t('review.items.lowConfidence')}
              />
            )}
          <div className="min-w-0 flex-1">
            <LineCategoryField
              overflowTooltip
              ariaLabel={cols.category}
              item={item}
              onChange={onChange}
            />
          </div>
          <CategoryReasoning text={item.category_reasoning} />
        </div>
      </TableCell>
      {onDelete && (
        <TableCell className="w-12">
          <button
            type="button"
            aria-label={t('review.items.deleteAria')}
            className="text-muted-foreground hover:text-destructive"
            onClick={onDelete}
          >
            <Trash2 className="h-4 w-4" />
          </button>
        </TableCell>
      )}
    </TableRow>
  );
}
