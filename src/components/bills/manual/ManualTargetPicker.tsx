import type { ReactElement } from 'react';
import { Controller, useFormContext } from 'react-hook-form';
import { CategoryPicker } from '@/components/categories/CategoryPicker';
import type { RecentCategory } from '@/types/categories';
import type { ManualForm } from './manualRow';

interface ManualTargetPickerProps {
  name: `rows.${number}.category` | `rows.${number}.parts.${number}.category`;
  pickerProps: { id: string; 'aria-label': string; disabled: boolean };
  recent: RecentCategory[] | undefined;
}

/** Where a row or a part goes: a group, a category or a sub-category. */
export function ManualTargetPicker({
  name,
  pickerProps,
  recent,
}: ManualTargetPickerProps): ReactElement {
  const { control } = useFormContext<ManualForm>();
  return (
    <Controller
      control={control}
      name={name}
      render={({ field }) => (
        <CategoryPicker
          {...pickerProps}
          withGroups
          wrapOnPhone
          value={field.value}
          onChange={field.onChange}
          recent={recent}
        />
      )}
    />
  );
}
