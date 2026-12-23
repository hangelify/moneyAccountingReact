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
      <div className="-mt-1 flex items-center justify-between gap-2">
        <span className="text-sm font-medium">
          {t('manual.card', { row: index + 1 })}
        </span>
        <div className="-mr-2 flex gap-1">
          {f.more}
          {f.remove}
        </div>
      </div>
      {/* Side by side while both fit, else the amount wraps under the date:
          a date input doesn't shrink below its picker (HAN-273). */}
      <div className="flex flex-wrap gap-2 [&>*]:min-w-0">
        <div className="flex-[1_1_9.5rem]">{f.date}</div>
        <div className="flex-[1_1_6rem]">{f.amount}</div>
      </div>
      {f.category}
      {f.parts}
      {f.note}
      {f.extra}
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
