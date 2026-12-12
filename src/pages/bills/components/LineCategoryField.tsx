import type { ReactElement } from 'react';
import { CategoryPicker } from '@/components/categories/CategoryPicker';
import { LineGroupChip } from '@/components/categories/LineGroupChip';
import type { BillEditItem } from '@/types/bills';
import { useLineGroup } from './useLineGroup';

interface LineCategoryFieldProps {
  item: BillEditItem;
  onChange: (patch: Partial<BillEditItem>) => void;
  ariaLabel: string | undefined;
  id?: string;
  overflowTooltip?: boolean;
}

/** An editable line's category picker with its group chip below. */
export function LineCategoryField({
  item,
  onChange,
  ariaLabel,
  id,
  overflowTooltip = false,
}: LineCategoryFieldProps): ReactElement {
  const lineGroup = useLineGroup(item, onChange);
  return (
    <>
      <CategoryPicker
        {...(id ? { id } : {})}
        overflowTooltip={overflowTooltip}
        {...(ariaLabel ? { 'aria-label': ariaLabel } : {})}
        value={{ category: item.category, sub_category: item.sub_category }}
        onChange={lineGroup.onCategory}
      />
      <LineGroupChip
        group={item.group}
        lineName={item.name}
        groups={lineGroup.groups}
        onMove={lineGroup.onMove}
        onReset={lineGroup.onReset}
      />
    </>
  );
}
