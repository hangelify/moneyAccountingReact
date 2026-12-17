import { useEffect } from 'react';
import type { KeyboardEvent, MouseEvent, ReactElement } from 'react';
import { FormProvider, useWatch, type FieldErrors } from 'react-hook-form';
import { MAX_MANUAL_BATCH_ROWS } from '@/const/bills';
import type { Currency } from '@/const/currency';
import { useRecentCategories } from '@/hooks/useRecentCategories';
import { useMediaQuery } from '@/lib/useMediaQuery';
import { removeDraft } from './manualDraft';
import { ManualUnconfirmed } from './ManualUnconfirmed';
import { useManualSave } from './useManualSave';
import { focusAmountSoon, focusField, focusFirstError } from './manualFocus';
import { unbalancedCount } from './manualParts';
import { toBatchRequest } from './manualPayload';
import {
  newManualForm,
  rowsToSave,
  type ManualForm,
  type ManualRow,
} from './manualRow';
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
  /** Told when a save request goes out and when its reply is handled. */
  onSendingChange?: (sending: boolean) => void;
}

const isSaveKey = (e: KeyboardEvent): boolean =>
  e.key === 'Enter' && (e.ctrlKey || e.metaKey);

// Pressing a button keeps the focus in the field being typed in. Leaving it
// could show its error mid-click and move the button away from the pointer,
// losing the click. An open list's search box closes with the list, so there
// the button takes the focus. The clear dialog's events bubble here too: skip.
function keepFieldFocus(e: MouseEvent<HTMLFormElement>): void {
  const field = document.activeElement;
  if (e.button !== 0 || !field?.matches('input:not([role="combobox"])')) return;
  const button = (e.target as Element).closest('button');
  if (button && e.currentTarget.contains(button)) e.preventDefault();
}

function useReportSending(
  sending: boolean,
  report: ((sending: boolean) => void) | undefined
): void {
  useEffect(() => {
    report?.(sending);
    return () => report?.(false);
  }, [sending, report]);
}

// Something to save, nothing in flight, and every split row adds up.
const canSave = (busy: boolean, rows: ManualRow[]): boolean =>
  !busy && unbalancedCount(rows) === 0 && rowsToSave(rows).length > 0;

/** Typed cash expenses of one budget, saved as one batch. */
export function ManualExpensesForm(
  props: ManualExpensesFormProps
): ReactElement {
  const { hid, userId, householdCurrency } = props;
  const state = useManualForm(userId, hid);
  const { form, rows } = state;
  const moves = useRowMoves(state);
  const flow = useManualSave(state, props);
  // Rows are locked while a request is out too: the reply resets the form.
  const locked = flow.pending !== null || flow.sending;
  const wide = useMediaQuery('(min-width: 768px)');
  const recent = useRecentCategories(true).data;
  const values = useWatch({ control: form.control, name: 'rows' });
  const count = rows.fields.length;
  const ids = rows.fields.map((f) => f.id);

  useEffect(() => {
    focusField(0, 'amount');
  }, []);

  useReportSending(flow.sending, props.onSendingChange);

  const actions: RowActions = {
    recent,
    householdCurrency,
    locked,
    onEnter: moves.addAfter,
    onRemove: moves.remove,
    onSplit: moves.split,
  };
  const save = (value: ManualForm): Promise<void> =>
    flow.send(toBatchRequest(value));
  const onInvalid = (errors: FieldErrors<ManualForm>): void =>
    focusFirstError(errors, count);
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
        onMouseDown={keepFieldFocus}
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
        {flow.pending && (
          <ManualUnconfirmed
            sending={flow.sending}
            onRetry={() =>
              void flow.send(flow.pending ?? toBatchRequest(form.getValues()))
            }
          />
        )}
        {wide ? (
          <ManualRowsTable ids={ids} actions={actions} />
        ) : (
          <ManualRowCards ids={ids} actions={actions} />
        )}
        <ManualFormFooter
          errors={flow.formErrors}
          rows={values}
          householdCurrency={householdCurrency}
          canAdd={count < MAX_MANUAL_BATCH_ROWS}
          canEdit={!locked}
          canSave={canSave(locked || flow.sending, values)}
          unbalanced={unbalancedCount(values)}
          onAdd={() => moves.addAfter(count - 1)}
          onClear={clear}
        />
      </form>
    </FormProvider>
  );
}
