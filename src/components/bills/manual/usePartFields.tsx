import type { ReactElement, ReactNode } from 'react';
import { useFormContext } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import type { RecentCategory } from '@/types/categories';
import { partError, partFieldId, partPath } from './manualFocus';
import type { ManualForm, ManualPartField } from './manualRow';
import { ManualAmountInput } from './ManualAmountInput';
import { ManualNoteInput } from './ManualNoteInput';
import { ManualTargetPicker } from './ManualTargetPicker';
import { FieldLabel } from './ManualFieldLabel';

/** What every part needs from its row. */
export interface PartActions {
  recent: RecentCategory[] | undefined;
  locked: boolean;
  /** Cards: each field shows its name over it. */
  labels: boolean;
  /** Enter in a part's note: on to the next part, adding one after the last. */
  onEnter: (part: number) => void;
  onGive: (part: number) => void;
  onRemove: (part: number) => void;
}

export interface PartFields {
  category: ReactElement;
  amount: ReactElement;
  note: ReactElement;
  give: ReactElement;
  remove: ReactElement;
}

type PartBase = {
  id: string;
  'aria-label': string;
  disabled: boolean;
} & Record<string, unknown>;

// Ids, labels, error links and error text of one part's fields.
function usePartShell(
  index: number,
  part: number,
  locked: boolean,
  labels: boolean
): {
  base: (field: ManualPartField) => PartBase;
  shell: (field: ManualPartField, node: ReactNode) => ReactElement;
} {
  const { t } = useTranslation('bills');
  const { formState } = useFormContext<ManualForm>();
  const id = (field: ManualPartField): string =>
    partFieldId(index, part, field);
  const message = (field: ManualPartField): string | undefined =>
    partError(formState.errors, index, part, field);
  return {
    base: (field) => ({
      id: id(field),
      'aria-label': t('manual.partField', {
        field: t(`manual.columns.${field}`),
        part: part + 1,
        row: index + 1,
      }),
      disabled: locked,
      ...(message(field) === undefined
        ? {}
        : { 'aria-invalid': true, 'aria-describedby': `${id(field)}-error` }),
    }),
    shell: (field, node) => {
      const text = message(field);
      return (
        <div className="min-w-0">
          {labels && (
            <FieldLabel htmlFor={id(field)}>
              {t(`manual.columns.${field}`)}
            </FieldLabel>
          )}
          {node}
          {text !== undefined && (
            <p
              id={`${id(field)}-error`}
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

// A part's target, amount and note.
function usePartInputs(
  index: number,
  part: number,
  actions: PartActions
): Pick<PartFields, 'category' | 'amount' | 'note'> {
  const { base, shell } = usePartShell(
    index,
    part,
    actions.locked,
    actions.labels
  );
  return {
    category: shell(
      'category',
      <ManualTargetPicker
        name={partPath(index, part, 'category')}
        pickerProps={base('category')}
        recent={actions.recent}
      />
    ),
    amount: shell(
      'amount',
      <ManualAmountInput
        name={partPath(index, part, 'amount')}
        inputProps={base('amount')}
      />
    ),
    note: shell(
      'note',
      <ManualNoteInput
        name={partPath(index, part, 'note')}
        inputProps={base('note')}
        onEnter={() => actions.onEnter(part)}
      />
    ),
  };
}

/** One part's fields and buttons, laid out by `ManualRowParts`. */
export function usePartFields(
  index: number,
  part: number,
  actions: PartActions
): PartFields {
  const { t } = useTranslation('bills');
  const names = { part: part + 1, row: index + 1 };
  return {
    ...usePartInputs(index, part, actions),
    give: (
      <Button
        type="button"
        variant="ghost"
        size="sm"
        aria-label={t('manual.giveRemainderLabel', names)}
        disabled={actions.locked}
        onClick={() => actions.onGive(part)}
      >
        {t('manual.giveRemainder')}
      </Button>
    ),
    remove: (
      <Button
        type="button"
        variant="ghost"
        size="icon"
        aria-label={t('manual.removePart', names)}
        disabled={actions.locked}
        onClick={() => actions.onRemove(part)}
      >
        <X aria-hidden className="h-4 w-4" />
      </Button>
    ),
  };
}
