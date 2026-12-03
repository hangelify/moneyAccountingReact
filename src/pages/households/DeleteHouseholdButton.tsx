import { useRef, useState, type ReactElement } from 'react';
import { useTranslation } from 'react-i18next';
import type { TFunction } from 'i18next';
import { ApiError } from '@/auth/apiError';
import { householdErrorReason } from '@/auth/householdErrorReason';
import { ConfirmDialog } from '@/components/common/ConfirmDialog';
import { Button } from '@/components/ui/button';
import { toast } from '@/components/ui/use-toast';
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from '@/components/ui/tooltip';
import { useHouseholds } from '@/contexts/HouseholdContext';
import { useHouseholdDetail } from '@/hooks/useHouseholdDetail';
import { useDeleteHousehold } from '@/hooks/useHouseholdMutations';
import { memberName } from '@/lib/memberName';
import type { DeleteHouseholdResponse, Household } from '@/types/households';

function failureKey(error: unknown): `delete.${string}` {
  if (householdErrorReason(error) === 'last_household') return 'delete.onlyOne';
  if (error instanceof ApiError && error.status === 403) {
    return 'delete.forbidden';
  }
  return 'delete.failed';
}

/** Success toast title; null result = the budget was already gone (404). */
function doneTitle(
  t: TFunction<'households'>,
  result: DeleteHouseholdResponse | null,
  member: string
): string {
  if (result?.outcome === 'transferred') {
    return t('delete.doneTransferred', { member });
  }
  if (result?.outcome === 'copied') {
    return t('delete.doneCopied', { count: result.copies.length });
  }
  return t('delete.done');
}

/**
 * What deleting does to the other members: with one, the budget goes to them
 * (their name is loaded while the dialog is open); with more, each gets a copy.
 */
function useDeletePreview(
  household: Household,
  open: boolean
): {
  description: string;
  confirmLabel: string;
  member: string;
  loading: boolean;
} {
  const { t } = useTranslation('households');
  const others = household.member_count - 1;
  const detail = useHouseholdDetail(household.id, open && others === 1);
  // Only the owner deletes, and a budget has one owner: the rest are members.
  const other = detail.data?.members.find((m) => m.role !== 'owner');
  const member = other ? memberName(other) : t('delete.otherMember');

  if (others === 1) {
    return {
      description: t('delete.transfer', { name: household.name, member }),
      confirmLabel: t('delete.handOver'),
      member,
      loading: detail.isPending,
    };
  }
  let description: string;
  if (others > 1) description = t('delete.copies', { count: others });
  else if (household.bill_count > 0) {
    description = t('delete.withBills', { count: household.bill_count });
  } else description = t('delete.noBills');
  return {
    description,
    confirmLabel: t('delete.confirm'),
    member,
    loading: false,
  };
}

export function DeleteHouseholdButton({
  household,
  onDeleted,
}: {
  household: Household;
  /** Called once the dialog has gone, to move focus off the removed card. */
  onDeleted?: (() => void) | undefined;
}): ReactElement {
  const { t } = useTranslation('households');
  const { households } = useHouseholds();
  const mutation = useDeleteHousehold();
  const [open, setOpen] = useState(false);
  const deleted = useRef(false);
  const preview = useDeletePreview(household, open);

  const blocked = households.length === 1 ? t('delete.onlyOne') : null;

  const onConfirm = async (): Promise<void> => {
    // Read before deleting: the mutation drops this budget's detail query.
    const { member } = preview;
    try {
      const result = await mutation.mutateAsync(household.id);
      deleted.current = true;
      toast({ variant: 'success', title: doneTitle(t, result, member) });
    } catch (error) {
      toast({ variant: 'destructive', title: t(failureKey(error)) });
    }
    setOpen(false);
  };

  const button = (
    <Button
      type="button"
      variant="destructive"
      size="sm"
      disabled={blocked !== null}
      onClick={() => setOpen(true)}
    >
      {t('delete.button')}
    </Button>
  );

  return (
    <>
      {blocked ? (
        <TooltipProvider>
          <Tooltip>
            <TooltipTrigger asChild>
              <span tabIndex={0} className="inline-block">
                {button}
              </span>
            </TooltipTrigger>
            <TooltipContent>{blocked}</TooltipContent>
          </Tooltip>
        </TooltipProvider>
      ) : (
        button
      )}
      <ConfirmDialog
        open={open}
        onOpenChange={setOpen}
        variant="destructive"
        title={t('delete.title', { name: household.name })}
        description={preview.description}
        confirmLabel={preview.confirmLabel}
        confirmDisabled={preview.loading}
        onConfirm={onConfirm}
        onCloseAutoFocus={(event) => {
          if (!deleted.current) return;
          // The trigger is gone with the card: focus would fall to <body>.
          event.preventDefault();
          onDeleted?.();
        }}
      />
    </>
  );
}
