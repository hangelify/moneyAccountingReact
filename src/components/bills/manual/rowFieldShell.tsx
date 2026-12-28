import type { KeyboardEvent, ReactElement, ReactNode } from 'react';
import { useFormContext } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import type { Currency } from '@/const/currency';
import type { RecentCategory } from '@/types/categories';
import { fieldId, rowError } from './manualFocus';
import { FieldLabel } from './ManualFieldLabel';
import type { ManualField, ManualForm } from './manualRow';

/** What every row needs from the form. */
export interface RowActions {
  recent: RecentCategory[] | undefined;
  householdCurrency: Currency;
  /** A save is unconfirmed: nothing can change. */
  locked: boolean;
  /** Cards: each field shows its name over it (a table has column headers). */
  labels: boolean;
  onEnter: (index: number) => void;
  onRemove: (index: number) => void;
  /** Splits a row into two parts, the row's target going to the first. */
  onSplit: (index: number) => void;
}

// Enter alone, not a shortcut and not mid-composition (IME).
export const plainEnter = (e: KeyboardEvent): boolean =>
  e.key === 'Enter' &&
  !e.ctrlKey &&
  !e.metaKey &&
  !e.shiftKey &&
  !e.nativeEvent.isComposing;

/** onKeyDown for a field where plain Enter does nothing (Ctrl/Cmd+Enter saves). */
export const ignorePlainEnter = (e: KeyboardEvent): void => {
  if (plainEnter(e)) e.preventDefault();
};

export function useFieldShell(
  index: number,
  labels: boolean
): {
  label: (field: ManualField) => string;
  shell: (field: ManualField, control: ReactNode) => ReactElement;
  invalid: (field: ManualField) => boolean;
} {
  const { t } = useTranslation('bills');
  const { formState } = useFormContext<ManualForm>();
  const message = (field: ManualField): string | undefined =>
    rowError(formState.errors, index, field);
  return {
    label: (field) =>
      t('manual.field', {
        field: t(`manual.columns.${field}`),
        row: index + 1,
      }),
    invalid: (field) => message(field) !== undefined,
    shell: (field, control) => {
      const text = message(field);
      return (
        <div className="min-w-0">
          {labels && (
            <FieldLabel htmlFor={fieldId(index, field)}>
              {t(`manual.columns.${field}`)}
            </FieldLabel>
          )}
          {control}
          {text !== undefined && (
            <p
              id={`${fieldId(index, field)}-error`}
              className="mt-1 text-xs text-destructive"
            >
              {t(text, { defaultValue: text })}
            </p>
          )}
        </div>
      );
    },
  };
}

export type Shell = ReturnType<typeof useFieldShell>;

export interface BaseProps {
  id: string;
  'aria-label': string;
  disabled: boolean;
  'aria-invalid'?: boolean;
  'aria-describedby'?: string;
}

/** A field's id, name and, when it has an error, the link to its text. */
export function baseProps(
  index: number,
  actions: RowActions,
  shell: Shell,
  field: ManualField
): BaseProps {
  return {
    id: fieldId(index, field),
    'aria-label': shell.label(field),
    disabled: actions.locked,
    ...(shell.invalid(field)
      ? {
          'aria-invalid': true,
          'aria-describedby': `${fieldId(index, field)}-error`,
        }
      : {}),
  };
}
