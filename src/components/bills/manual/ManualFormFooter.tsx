import { useState, type ReactElement } from 'react';
import { useTranslation } from 'react-i18next';
import { Plus } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { ConfirmDialog } from '@/components/common/ConfirmDialog';
import type { Currency } from '@/const/currency';
import { ManualTotals } from './ManualTotals';
import type { ManualRow } from './manualRow';

interface ManualFormFooterProps {
  rows: ManualRow[];
  householdCurrency: Currency;
  canAdd: boolean;
  canEdit: boolean;
  canSave: boolean;
  onAdd: () => void;
  /** Runs after the user confirms. */
  onClear: () => void;
}

/** Add row and totals, then Clear and Save. */
export function ManualFormFooter({
  rows,
  householdCurrency,
  canAdd,
  canEdit,
  canSave,
  onAdd,
  onClear,
}: ManualFormFooterProps): ReactElement {
  const { t } = useTranslation('bills');
  const [confirming, setConfirming] = useState(false);
  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <Button
          type="button"
          variant="outline"
          size="sm"
          disabled={!canAdd || !canEdit}
          onClick={onAdd}
        >
          <Plus aria-hidden className="h-4 w-4" />
          {t('manual.addRow')}
        </Button>
        <ManualTotals rows={rows} householdCurrency={householdCurrency} />
      </div>
      <div className="flex justify-end gap-2">
        <Button
          type="button"
          variant="ghost"
          disabled={!canEdit}
          onClick={() => setConfirming(true)}
        >
          {t('manual.clear')}
        </Button>
        <Button
          type="submit"
          aria-keyshortcuts="Control+Enter Meta+Enter"
          title={t('manual.saveHint')}
          disabled={!canSave}
        >
          {t('manual.save')}
        </Button>
      </div>
      <ConfirmDialog
        open={confirming}
        onOpenChange={setConfirming}
        title={t('manual.clearConfirm.title')}
        description={t('manual.clearConfirm.description')}
        confirmLabel={t('manual.clearConfirm.confirm')}
        variant="destructive"
        onConfirm={onClear}
      />
    </>
  );
}
