import { useState } from 'react';
import type { ReactElement } from 'react';
import { Controller, useFormContext, useWatch } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { Ellipsis, X } from 'lucide-react';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { CategoryPicker } from '@/components/categories/CategoryPicker';
import { MarketCombobox } from '@/components/markets/MarketCombobox';
import { CurrencySelect } from '@/components/currency/CurrencySelect';
import { rowPath } from './manualFocus';
import { ManualRowParts } from './ManualRowParts';
import { ManualAmountInput } from './ManualAmountInput';
import { ManualNoteInput } from './ManualNoteInput';
import {
  aria,
  baseProps,
  ignorePlainEnter,
  useFieldShell,
  type BaseProps,
  type Shell,
  type RowActions,
} from './rowFieldShell';

export type { RowActions };
import type { ManualField, ManualForm } from './manualRow';

export interface RowFields {
  date: ReactElement;
  amount: ReactElement;
  category: ReactElement;
  note: ReactElement;
  more: ReactElement;
  remove: ReactElement;
  /** Market, currency and "Split by groups", when "⋯" is open. */
  extra: ReactElement | null;
  /** A split row's parts. */
  parts: ReactElement | null;
}

// Date, amount and note: plain inputs.
function useInputFields(
  index: number,
  actions: RowActions,
  shell: Shell
): Pick<RowFields, 'date' | 'amount' | 'note'> {
  const { control } = useFormContext<ManualForm>();
  const base = (field: ManualField): BaseProps & Record<string, unknown> => ({
    ...baseProps(index, actions, shell, field),
    ...aria(shell, index, field),
  });
  return {
    date: shell.shell(
      'bill_date',
      <Controller
        control={control}
        name={rowPath(index, 'bill_date')}
        render={({ field }) => (
          <Input
            type="date"
            {...base('bill_date')}
            {...field}
            onKeyDown={ignorePlainEnter}
          />
        )}
      />
    ),
    amount: shell.shell(
      'amount',
      <ManualAmountInput
        name={rowPath(index, 'amount')}
        inputProps={base('amount')}
      />
    ),
    note: shell.shell(
      'note',
      <ManualNoteInput
        name={rowPath(index, 'note')}
        inputProps={base('note')}
        onEnter={() => actions.onEnter(index)}
      />
    ),
  };
}

// The row's target; a split row shows its part count instead.
function useTargetField(
  index: number,
  actions: RowActions,
  shell: Shell,
  partCount: number
): ReactElement {
  const { t } = useTranslation('bills');
  const { control } = useFormContext<ManualForm>();
  const base = (field: ManualField): BaseProps =>
    baseProps(index, actions, shell, field);
  if (partCount > 0)
    return (
      <p className="flex h-9 items-center text-sm text-muted-foreground">
        {t('manual.splitInto', { count: partCount })}
      </p>
    );
  return shell.shell(
    'category',
    <Controller
      control={control}
      name={rowPath(index, 'category')}
      render={({ field }) => (
        <CategoryPicker
          {...base('category')}
          withGroups
          value={field.value}
          onChange={field.onChange}
          recent={actions.recent}
        />
      )}
    />
  );
}

// Category, and behind "⋯" market and currency: pickers. A split row has no
// target of its own: its parts do.
function usePickerFields(
  index: number,
  actions: RowActions,
  shell: Shell,
  expanded: boolean
): Pick<RowFields, 'category' | 'extra'> {
  const { t } = useTranslation('bills');
  const { control } = useFormContext<ManualForm>();
  const parts = useWatch({ control, name: rowPath(index, 'parts') });
  const split = parts.length > 0;
  const base = (field: ManualField): BaseProps =>
    baseProps(index, actions, shell, field);
  const category = useTargetField(index, actions, shell, parts.length);
  if (!expanded) return { category, extra: null };
  const extra = (
    <div className="grid gap-2 sm:grid-cols-2">
      {shell.shell(
        'market',
        <Controller
          control={control}
          name={rowPath(index, 'market')}
          render={({ field }) => (
            <MarketCombobox
              {...base('market')}
              value={field.value}
              onChange={field.onChange}
            />
          )}
        />
      )}
      {shell.shell(
        'currency',
        <Controller
          control={control}
          name={rowPath(index, 'currency')}
          render={({ field }) => (
            <CurrencySelect
              {...base('currency')}
              value={field.value}
              onChange={field.onChange}
              emptyLabel={t('manual.householdCurrency', {
                currency: actions.householdCurrency,
              })}
            />
          )}
        />
      )}
      {!split && (
        <Button
          type="button"
          variant="outline"
          size="sm"
          className="justify-self-start"
          disabled={actions.locked}
          onClick={() => actions.onSplit(index)}
        >
          {t('manual.split')}
        </Button>
      )}
    </div>
  );
  return { category, extra };
}

/** One row's fields and buttons, laid out by the table or the card. */
export function useRowFields(index: number, actions: RowActions): RowFields {
  const { t } = useTranslation('bills');
  const { control } = useFormContext<ManualForm>();
  const shell = useFieldShell(index);
  const market = useWatch({ control, name: rowPath(index, 'market') });
  const currency = useWatch({ control, name: rowPath(index, 'currency') });
  const [open, setOpen] = useState(() => market !== null || currency !== null);
  const expanded = open || shell.invalid('market') || shell.invalid('currency');
  const parts = useWatch({ control, name: rowPath(index, 'parts') });
  const row = index + 1;
  return {
    parts:
      parts.length > 0 ? (
        <ManualRowParts index={index} actions={actions} />
      ) : null,
    ...useInputFields(index, actions, shell),
    ...usePickerFields(index, actions, shell, expanded),
    more: (
      <Button
        type="button"
        variant="ghost"
        size="icon"
        aria-label={t('manual.more', { row })}
        aria-expanded={expanded}
        onClick={() => setOpen(!expanded)}
      >
        <Ellipsis aria-hidden className="h-4 w-4" />
      </Button>
    ),
    remove: (
      <Button
        type="button"
        variant="ghost"
        size="icon"
        aria-label={t('manual.remove', { row })}
        disabled={actions.locked}
        onClick={() => actions.onRemove(index)}
      >
        <X aria-hidden className="h-4 w-4" />
      </Button>
    ),
  };
}
