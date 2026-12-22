import { useState, type ReactElement } from 'react';
import { useTranslation } from 'react-i18next';
import { Plus } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { ConfirmDialog } from '@/components/common/ConfirmDialog';
import type { Currency } from '@/const/currency';
import { ManualTotals } from './ManualTotals';
import type { ManualRow } from './manualRow';

interface ManualFormFooterProps {
  /** The server's errors for the whole batch. */
  errors: string[];
  rows: ManualRow[];
  householdCurrency: Currency;
  canAdd: boolean;
  canEdit: boolean;
  canSave: boolean;
  /** Split rows whose parts don't add up: saving waits for them. */
  unbalanced: number;
  onAdd: () => void;
  /** Runs after the user confirms. */
  onClear: () => void;
}

/** Add row and totals, then Clear and Save. */
export function ManualFormFooter({
  errors,
  rows,
  householdCurrency,
  canAdd,
  canEdit,
  canSave,
  unbalanced,
  onAdd,
  onClear,
}: ManualFormFooterProps): ReactElement {
  const { t } = useTranslation('bills');
  const [confirming, setConfirming] = useState(false);
  return (
    <>
      {errors.map((m) => (
        <p key={m} role="alert" className="text-sm text-destructive">
          {m}
        </p>
      ))}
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
      <div className="flex items-center justify-end gap-2">
        {unbalanced > 0 && (
          <p className="text-sm text-destructive" aria-live="polite">
            {t('manual.unbalanced', { count: unbalanced })}
          </p>
        )}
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
