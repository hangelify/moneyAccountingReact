import type { ReactElement } from 'react';
import { useTranslation } from 'react-i18next';
import type { LimitConflict, RuleReason } from '@/api/limitConflicts';
import { ConfirmDialog } from '@/components/common/ConfirmDialog';
import { formatAmount, formatLongDate } from '@/lib/format';
import { todayUtcIsoDate } from '@/lib/limitPeriods';
import type { LimitTarget } from '@/types/categoryLimits';

/** The limits that a save would replace, waiting for the user's yes. */
export interface LimitReplace {
  reason: RuleReason;
  limits: LimitConflict[];
  /** Not the limits the user has just agreed to replace. */
  changed: boolean;
}

/** Asks to end the limits in the way of saving the limit of `target`. */
export function LimitConflictDialog({
  target,
  replace,
  onConfirm,
  onCancel,
}: {
  target: LimitTarget;
  replace: LimitReplace;
  onConfirm: () => Promise<void>;
  onCancel: () => void;
}): ReactElement {
  const { t, i18n } = useTranslation('limits');
  const { reason, limits, changed } = replace;
  // A category's limit is refused by its group: the one in the list.
  const name =
    reason === 'category_in_limited_group'
      ? (limits[0]?.target.name ?? '')
      : target.name;
  const warning = t(`conflict.warn_${reason}`);

  const itemText = (l: LimitConflict): string => {
    const amount = formatAmount(l.amount, l.currency, i18n.language);
    const per = t(`per.${l.period_type}`);
    const limit = `${amount} ${per}`;
    if (l.effective_to === null) {
      return t('conflict.item', { name: l.target.name, limit });
    }
    // A version that already ended is history; one ending later was removed.
    const key =
      l.effective_to <= todayUtcIsoDate()
        ? 'conflict.itemPast'
        : 'conflict.itemUntil';
    return t(key, {
      name: l.target.name,
      limit,
      date: formatLongDate(l.effective_to, i18n.language),
    });
  };

  return (
    <ConfirmDialog
      open
      onOpenChange={(open) => {
        if (!open) onCancel();
      }}
      variant="destructive"
      title={t(`conflict.title_${reason}`, { name })}
      description={changed ? `${t('conflict.changed')} ${warning}` : warning}
      confirmLabel={t('conflict.confirm')}
      onConfirm={onConfirm}
    >
      <ul className="list-disc space-y-1 pl-5 text-sm break-words">
        {limits.map((l) => (
          <li key={l.id}>{itemText(l)}</li>
        ))}
      </ul>
    </ConfirmDialog>
  );
}
