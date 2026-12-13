import { useEffect } from 'react';
import type { KeyboardEvent, ReactElement } from 'react';
import { FormProvider, useWatch, type FieldErrors } from 'react-hook-form';
import { manualBatchApi } from '@/api/manualBatch';
import { MAX_MANUAL_BATCH_ROWS } from '@/const/bills';
import type { Currency } from '@/const/currency';
import { useRecentCategories } from '@/hooks/useRecentCategories';
import { useMediaQuery } from '@/lib/useMediaQuery';
import { removeDraft } from './manualDraft';
import { firstError, focusAmountSoon, focusField } from './manualFocus';
import { toBatchRequest } from './manualPayload';
import { newManualForm, rowsToSave, type ManualForm } from './manualRow';
import { ManualFormFooter } from './ManualFormFooter';
import { ManualRowCards } from './ManualRowCards';
import { ManualRowsTable } from './ManualRowsTable';
import { useManualForm, useRowMoves } from './useManualForm';
import type { RowActions } from './useRowFields';

export interface ManualExpensesFormProps {
  hid: string;
  userId: string;
  householdCurrency: Currency;
  onSaved: () => void;
  onSessionEnded: () => void;
  onForbidden: (err: unknown) => void;
}

const isSaveKey = (e: KeyboardEvent): boolean =>
  e.key === 'Enter' && (e.ctrlKey || e.metaKey);

/** Typed cash expenses of one budget, saved as one batch. */
export function ManualExpensesForm(
  props: ManualExpensesFormProps
): ReactElement {
  const { hid, userId, householdCurrency, onSaved } = props;
  const state = useManualForm(userId, hid);
  const { form, rows } = state;
  const moves = useRowMoves(state);
  const wide = useMediaQuery('(min-width: 768px)');
  const recent = useRecentCategories(true).data;
  const values = useWatch({ control: form.control, name: 'rows' });
  const count = rows.fields.length;
  const ids = rows.fields.map((f) => f.id);

  useEffect(() => {
    focusField(0, 'amount');
  }, []);

  const actions: RowActions = {
    recent,
    householdCurrency,
    locked: false,
    onEnter: moves.addAfter,
    onRemove: moves.remove,
  };
  const save = async (value: ManualForm): Promise<void> => {
    await manualBatchApi.create(hid, toBatchRequest(value));
    form.reset(newManualForm());
    removeDraft(userId, hid);
    onSaved();
  };
  const onInvalid = (errors: FieldErrors<ManualForm>): void => {
    const first = firstError(errors, count);
    if (first) focusField(first.index, first.field);
  };
  const submit = (): void => void form.handleSubmit(save, onInvalid)();
  const clear = (): void => {
    form.reset(newManualForm());
    removeDraft(userId, hid);
    focusAmountSoon(0);
  };

  return (
    <FormProvider {...form}>
      <form
        noValidate
        className="space-y-3"
        onSubmit={(e) => {
          e.preventDefault();
          submit();
        }}
        onKeyDown={(e) => {
          if (!isSaveKey(e)) return;
          e.preventDefault();
          submit();
        }}
      >
        {wide ? (
          <ManualRowsTable ids={ids} actions={actions} />
        ) : (
          <ManualRowCards ids={ids} actions={actions} />
        )}
        <ManualFormFooter
          rows={values}
          householdCurrency={householdCurrency}
          canAdd={count < MAX_MANUAL_BATCH_ROWS}
          canEdit
          canSave={
            rowsToSave(values).length > 0 && !form.formState.isSubmitting
          }
          onAdd={() => moves.addAfter(count - 1)}
          onClear={clear}
        />
      </form>
    </FormProvider>
  );
}
