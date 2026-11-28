import type { ReactElement } from 'react';
import type { CategoryView } from '../listCategory';
import { CategoryFilterChip } from './CategoryFilterChip';
import { CategoryTotal } from './CategoryTotal';

// The category chip and, once loaded, the category's total.
export function CategoryHeader({
  view,
  onRemove,
}: {
  view: CategoryView;
  onRemove: () => void;
}): ReactElement {
  const { data } = view;
  return (
    <div className="flex flex-col gap-2">
      <CategoryFilterChip
        name={data?.category.name ?? null}
        unavailable={view.unavailable}
        onRemove={onRemove}
      />
      {data && (
        <CategoryTotal
          name={data.category.name}
          total={data.category_total}
          currency={data.household_currency}
          unconvertedLines={data.unconverted_lines}
        />
      )}
    </div>
  );
}
