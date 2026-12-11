import type { ReactElement } from 'react';
import { useTranslation } from 'react-i18next';
import { ConfirmDialog } from '@/components/common/ConfirmDialog';
import { formatAmount } from '@/lib/format';
import type { CategoryMover, MoveConflict } from './useCategoryMover';

/** Asks to end the limit of a category that joins a group with its own. */
export function MoveConflictDialog({
  conflict,
  mover,
}: {
  conflict: MoveConflict;
  mover: CategoryMover;
}): ReactElement {
  const { t, i18n } = useTranslation('categoryGroups');
  const { t: tLimits } = useTranslation('limits');
  const names = { category: conflict.category.name, group: conflict.to.name };
  // Oldest first: the last one is in force.
  const limit = conflict.limits.at(-1);
  const amount =
    limit && formatAmount(limit.amount, limit.currency, i18n.language);
  const per = limit && tLimits(`per.${limit.period_type}`);
  const description = t('move.conflict.description', {
    ...names,
    limit: `${amount ?? ''} ${per ?? ''}`,
  });

  return (
    <ConfirmDialog
      open
      onOpenChange={(open) => {
        if (!open) mover.cancel();
      }}
      variant="destructive"
      title={t('move.conflict.title', names)}
      description={
        conflict.changed
          ? `${t('move.conflict.changed')} ${description}`
          : description
      }
      confirmLabel={t('move.conflict.confirm')}
      onConfirm={mover.confirm}
      onCloseAutoFocus={mover.returnFocus}
    />
  );
}
