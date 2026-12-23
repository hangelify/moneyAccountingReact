import { useEffect, type ReactElement } from 'react';
import { useFieldArray, useFormContext, useWatch } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { Plus } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { MAX_MANUAL_PARTS } from '@/const/bills';
import { focusField, focusPartField, partPath, rowPath } from './manualFocus';
import { emptyPart, giveRemainder, unsplitRow } from './manualParts';
import type { ManualForm } from './manualRow';
import { PartsRemainder } from './PartsRemainder';
import type { RowActions } from './rowFieldShell';
import { usePartFields, type PartActions } from './usePartFields';

function PartLine({
  index,
  part,
  actions,
}: {
  index: number;
  part: number;
  actions: PartActions;
}): ReactElement {
  const { t } = useTranslation('bills');
  const f = usePartFields(index, part, actions);
  return (
    <div
      role="group"
      aria-label={t('manual.part', { part: part + 1, row: index + 1 })}
      className="space-y-2 border-l-2 pl-3 md:grid md:grid-cols-[16rem_7rem_minmax(0,1fr)_auto_auto] md:items-start md:gap-2 md:space-y-0"
    >
      {f.category}
      {f.amount}
      {f.note}
      <div className="flex justify-end gap-1 md:contents">
        {f.give}
        {f.remove}
      </div>
    </div>
  );
}

// Adding a part checks the whole array, before the new part is filled in;
// in onTouched mode its fields aren't checked again until they blur (a
// picker never does). Re-check the parts with errors as their values change.
function useRecheckParts(index: number): void {
  const { control, getFieldState, trigger } = useFormContext<ManualForm>();
  const parts = useWatch({ control, name: rowPath(index, 'parts') });
  const amount = useWatch({ control, name: rowPath(index, 'amount') });
  // Only on a change of the values: a server's error must stay until then.
  useEffect(() => {
    const path = rowPath(index, 'parts');
    if (getFieldState(path).invalid) void trigger(path);
  }, [parts, amount, index, getFieldState, trigger]);
}

/** A split row's parts, "Add part" and what is left to split. */
export function ManualRowParts({
  index,
  actions,
}: {
  index: number;
  actions: RowActions;
}): ReactElement {
  const { t } = useTranslation('bills');
  const { control, getValues, setValue, clearErrors, getFieldState, trigger } =
    useFormContext<ManualForm>();
  const parts = useFieldArray({ control, name: rowPath(index, 'parts') });
  useRecheckParts(index);
  const count = parts.fields.length;
  const row = (): ManualForm['rows'][number] =>
    getValues(`rows.${String(index)}` as `rows.${number}`);
  const add = (): void => {
    if (count >= MAX_MANUAL_PARTS) return;
    parts.append(emptyPart(), { shouldFocus: false });
    setTimeout(() => focusPartField(index, count, 'category'), 0);
  };
  const partActions: PartActions = {
    recent: actions.recent,
    locked: actions.locked,
    labels: actions.labels,
    onEnter: (part) => {
      if (part < count - 1) focusPartField(index, part + 1, 'category');
      else add();
    },
    onGive: (part) => {
      const amount = giveRemainder(row(), part).parts[part]?.amount ?? null;
      setValue(partPath(index, part, 'amount'), amount, {
        shouldValidate: true,
      });
    },
    onRemove: (part) => {
      if (count > 2) {
        parts.remove(part);
        return;
      }
      const current = row();
      const next = unsplitRow({
        ...current,
        parts: current.parts.filter((_, i) => i !== part),
      });
      setValue(rowPath(index, 'category'), next.category);
      // An amount taken from the part replaces "Enter an amount" under the row.
      setValue(rowPath(index, 'amount'), next.amount, {
        shouldValidate: current.amount === null && next.amount !== null,
      });
      setValue(rowPath(index, 'note'), next.note);
      setValue(rowPath(index, 'parts'), []);
      // Else the deleted parts' errors show on new ones after another split.
      clearErrors(rowPath(index, 'parts'));
      // Only now: a split row's own target isn't checked.
      const target = rowPath(index, 'category');
      if (getFieldState(target).invalid) void trigger(target);
      setTimeout(() => focusField(index, 'category'), 0);
    },
  };
  return (
    <div className="space-y-2 pl-2">
      {parts.fields.map((p, part) => (
        <PartLine key={p.id} index={index} part={part} actions={partActions} />
      ))}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <Button
          type="button"
          variant="outline"
          size="sm"
          disabled={count >= MAX_MANUAL_PARTS || actions.locked}
          onClick={add}
        >
          <Plus aria-hidden className="h-4 w-4" />
          {t('manual.addPart')}
        </Button>
        <PartsRemainder
          index={index}
          householdCurrency={actions.householdCurrency}
        />
      </div>
    </div>
  );
}
