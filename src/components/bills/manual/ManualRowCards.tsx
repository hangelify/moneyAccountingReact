import type { ReactElement } from 'react';
import { useTranslation } from 'react-i18next';
import { useRowFields, type RowActions } from './useRowFields';

function RowCard({
  index,
  actions,
}: {
  index: number;
  actions: RowActions;
}): ReactElement {
  const { t } = useTranslation('bills');
  const f = useRowFields(index, actions);
  return (
    <div
      role="group"
      aria-label={t('manual.card', { row: index + 1 })}
      className="space-y-2 rounded-md border p-3"
    >
      <div className="grid grid-cols-2 gap-2">
        {f.date}
        {f.amount}
      </div>
      {f.category}
      {f.parts}
      {f.note}
      {f.extra}
      <div className="flex justify-end gap-1">
        {f.more}
        {f.remove}
      </div>
    </div>
  );
}

/** The rows as cards, below 768px. */
export function ManualRowCards({
  ids,
  actions,
}: {
  ids: string[];
  actions: RowActions;
}): ReactElement {
  return (
    <div className="space-y-3">
      {ids.map((id, index) => (
        <RowCard key={id} index={index} actions={actions} />
      ))}
    </div>
  );
}
