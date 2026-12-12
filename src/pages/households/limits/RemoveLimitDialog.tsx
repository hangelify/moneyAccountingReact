import type { ReactElement } from 'react';
import { useTranslation } from 'react-i18next';
import { ConfirmDialog } from '@/components/common/ConfirmDialog';
import { toast } from '@/components/ui/use-toast';
import { ApiError } from '@/auth/apiError';
import {
  useRefreshCategoryLimits,
  useRemoveLimit,
} from '@/hooks/useCategoryLimits';
import { formatLongDate } from '@/lib/format';
import { limitPeriodEnd, todayUtcIsoDate } from '@/lib/limitPeriods';
import type { LimitTarget, SpendingLimit } from '@/types/categoryLimits';

/** Confirms removing a limit, which lives to the end of its period. */
export function RemoveLimitDialog({
  hid,
  target,
  limit,
  open,
  onOpenChange,
}: {
  hid: string;
  target: LimitTarget;
  limit: SpendingLimit;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}): ReactElement {
  const { t, i18n } = useTranslation('limits');
  const mutation = useRemoveLimit(hid);
  const refresh = useRefreshCategoryLimits(hid);
  const end = limitPeriodEnd(limit.period_type, todayUtcIsoDate());

  const onConfirm = async (): Promise<void> => {
    try {
      await mutation.mutateAsync(target);
    } catch (error) {
      if (error instanceof ApiError && error.status === 404) {
        toast({
          variant: 'destructive',
          title: t(
            target.type === 'group' ? 'errors.gone_group' : 'errors.gone'
          ),
        });
        refresh(true);
      } else {
        toast({ variant: 'destructive', title: t('remove.failed') });
      }
    }
    onOpenChange(false);
  };

  return (
    <ConfirmDialog
      open={open}
      onOpenChange={onOpenChange}
      variant="destructive"
      title={t('remove.title', { name: target.name })}
      description={t('remove.description', {
        date: formatLongDate(end, i18n.language),
      })}
      confirmLabel={t('remove.confirm')}
      onConfirm={onConfirm}
    />
  );
}
