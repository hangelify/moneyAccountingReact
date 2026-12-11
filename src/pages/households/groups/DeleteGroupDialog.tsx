import { useState, type ReactElement } from 'react';
import { useTranslation } from 'react-i18next';
import { ApiError } from '@/auth/apiError';
import { isHouseholdForbidden } from '@/auth/isHouseholdForbidden';
import { ConfirmDialog } from '@/components/common/ConfirmDialog';
import { toast } from '@/components/ui/use-toast';
import { useRemoveCategoryGroup } from '@/hooks/useCategoryGroups';
import { useGroupLimitQuery } from '@/hooks/useCategoryLimits';
import { formatAmount } from '@/lib/format';
import type { CategoryGroup } from '@/types/categoryGroups';

/** What deleting does to the group's limit; '' when it has none. The lists of
 *  limits hide it at once, so there is no end date to promise. */
function useLimitWarning(
  hid: string,
  groupId: string
): { text: string; loading: boolean } {
  const { t, i18n } = useTranslation('categoryGroups');
  const { t: tLimits } = useTranslation('limits');
  const { data: limit, isFetching, isError } = useGroupLimitQuery(hid, groupId);

  if (isFetching) return { text: '', loading: true };
  // An old answer may miss a new limit.
  if (isError) return { text: t('delete.maybeLimit'), loading: false };
  if (!limit) return { text: '', loading: false };
  const amount = formatAmount(limit.amount, limit.currency, i18n.language);
  const per = tLimits(`per.${limit.period_type}`);
  return {
    text: t('delete.limit', { limit: `${amount} ${per}` }),
    loading: false,
  };
}

/** Confirms deleting a group. Mount it only while open. */
export function DeleteGroupDialog({
  hid,
  group,
  onClose,
  onCloseAutoFocus,
}: {
  hid: string;
  group: CategoryGroup;
  onClose: () => void;
  onCloseAutoFocus: (event: Event) => void;
}): ReactElement {
  const { t } = useTranslation('categoryGroups');
  const mutation = useRemoveCategoryGroup(hid);
  const warning = useLimitWarning(hid, group.id);
  // The refresh after deleting finds no limit: without this the warning would
  // vanish before the dialog does.
  const [confirmedText, setConfirmedText] = useState<string | null>(null);

  const onConfirm = async (): Promise<void> => {
    setConfirmedText(warning.text);
    try {
      await mutation.mutateAsync(group.id);
    } catch (error) {
      // The household provider handles 403 for every mutation.
      if (!isHouseholdForbidden(error)) {
        const gone = error instanceof ApiError && error.status === 404;
        toast({
          variant: 'destructive',
          title: t(gone ? 'errors.gone' : 'delete.failed'),
        });
      }
    }
    onClose();
  };

  return (
    <ConfirmDialog
      open
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
      variant="destructive"
      title={t('delete.title', { name: group.name })}
      description={`${t('delete.description')} ${confirmedText ?? warning.text}`.trim()}
      confirmLabel={t('delete.confirm')}
      confirmDisabled={warning.loading}
      onConfirm={onConfirm}
      onCloseAutoFocus={onCloseAutoFocus}
    />
  );
}
