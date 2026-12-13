import type { ReactElement } from 'react';
import { Controller, useFormContext } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { Input } from '@/components/ui/input';
import type { ManualForm } from './manualRow';
import { plainEnter } from './rowFieldShell';

/** A row's or a part's note: plain Enter moves on. */
export function ManualNoteInput({
  name,
  inputProps,
  onEnter,
}: {
  name: `rows.${number}.note` | `rows.${number}.parts.${number}.note`;
  inputProps: { id: string; 'aria-label': string; disabled: boolean };
  onEnter: () => void;
}): ReactElement {
  const { t } = useTranslation('bills');
  const { control } = useFormContext<ManualForm>();
  return (
    <Controller
      control={control}
      name={name}
      render={({ field }) => (
        <Input
          {...inputProps}
          {...field}
          placeholder={t('manual.notePlaceholder')}
          onKeyDown={(e) => {
            if (!plainEnter(e)) return;
            e.preventDefault();
            onEnter();
          }}
        />
      )}
    />
  );
}
