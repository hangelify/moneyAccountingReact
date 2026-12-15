// src/pages/bills/BillDetailDrawer.tsx
import type { ReactElement } from 'react';
import { useParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
} from '@/components/ui/sheet';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import { useMediaQuery } from '@/lib/useMediaQuery';
import { BillDetailContent } from './components/BillDetailContent';
import { BillPhoto } from './components/BillPhoto';
import { BillDuplicateSection } from './components/BillDuplicateSection';
import { FailedBillNotice } from './components/FailedBillNotice';
import { DeleteBillButton } from './components/DeleteBillButton';
import { MoveBillButton } from './components/MoveBillButton';
import { useBillDetailActions } from './useBillDetailActions';
import { useDraftPhoto } from './useDraftPhoto';

export function BillDetailDrawer(): ReactElement | null {
  const { id } = useParams<{ id: string }>();
  const { t } = useTranslation('bills');
  const isDesktop = useMediaQuery('(min-width: 768px)');
  const actions = useBillDetailActions(id);
  const {
    bill,
    edits,
    setEdits,
    isEdited,
    shownErrors,
    isFailed,
    toggleEdit,
    confirm,
    isConfirming,
    canConfirm,
    save,
    isSaving,
    canSave,
    remove,
    isRemoving,
    canRemove,
    close,
    moveVisible,
    move,
    canMove,
    moveBlockedByEdits,
  } = actions;
  const photoUrl = useDraftPhoto(bill);

  if (!id) return null;

  const editLabel = (status: string | undefined, editing: boolean): string =>
    status === 'draft' || status === 'failed'
      ? t('confirmed.detail.reset')
      : editing
        ? t('confirmed.detail.cancel')
        : t('confirmed.detail.edit');

  const handleOpenChange = (next: boolean): void => {
    if (!next) close();
  };

  return (
    <Sheet open onOpenChange={handleOpenChange}>
      <SheetContent
        side={isDesktop ? 'right' : 'bottom'}
        // Only the bottom sheet is capped; the side sheet spans full height.
        className={cn(
          'flex flex-col gap-4 overflow-y-auto sm:max-w-md',
          !isDesktop && 'max-h-[90vh]'
        )}
      >
        <SheetHeader>
          <SheetTitle>{t('confirmed.detail.title')}</SheetTitle>
          {bill && (
            <div className="flex gap-2 pr-6">
              {(bill.status === 'draft' || isFailed) && (
                <Button size="sm" disabled={!canConfirm} onClick={confirm}>
                  {t('confirmed.detail.confirm')}
                </Button>
              )}
              {edits && (
                <Button size="sm" disabled={!canSave} onClick={save}>
                  {t('confirmed.detail.save')}
                </Button>
              )}
              <Button
                size="sm"
                variant="outline"
                disabled={
                  isConfirming ||
                  isSaving ||
                  isRemoving ||
                  ((bill.status === 'draft' || isFailed) && !isEdited)
                }
                onClick={toggleEdit}
              >
                {editLabel(bill.status, edits !== null)}
              </Button>
            </div>
          )}
        </SheetHeader>
        {bill && isFailed && <FailedBillNotice bill={bill} />}
        {bill && !isFailed && (
          <BillDuplicateSection bill={bill} actions={actions} />
        )}
        {photoUrl !== null && (
          <BillPhoto
            key={id}
            url={photoUrl}
            collapsible={!isDesktop}
            defaultShown={isFailed}
          />
        )}
        <BillDetailContent
          id={id}
          edits={edits}
          onEditsChange={setEdits}
          errors={shownErrors}
        />
        {bill && (
          <div className="mt-auto flex flex-col gap-2">
            {moveVisible && (
              <MoveBillButton
                onMove={move}
                disabled={!canMove}
                blockedByEdits={moveBlockedByEdits}
              />
            )}
            <DeleteBillButton
              bill={bill}
              onDelete={remove}
              disabled={!canRemove}
              className="w-full"
            />
          </div>
        )}
      </SheetContent>
    </Sheet>
  );
}
