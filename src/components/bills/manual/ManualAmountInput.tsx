import type { ReactElement } from 'react';
import { Controller, useFormContext } from 'react-hook-form';
import { DecimalInput } from '@/components/common/DecimalInput';
import type { ManualForm } from './manualRow';
import { ignorePlainEnter } from './rowFieldShell';

/** A row's or a part's amount: plain Enter does nothing. */
export function ManualAmountInput({
  name,
  inputProps,
}: {
  name: `rows.${number}.amount` | `rows.${number}.parts.${number}.amount`;
  inputProps: { id: string; 'aria-label': string; disabled: boolean };
}): ReactElement {
  const { control } = useFormContext<ManualForm>();
  return (
    <Controller
      control={control}
      name={name}
      render={({ field }) => (
        <DecimalInput
          {...inputProps}
          onKeyDown={ignorePlainEnter}
          ref={field.ref}
          value={field.value}
          onValueChange={field.onChange}
          onBlur={field.onBlur}
        />
      )}
    />
  );
}
