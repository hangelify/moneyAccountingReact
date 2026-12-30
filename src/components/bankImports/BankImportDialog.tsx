import { useState, type ReactElement } from 'react';
import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { FileText, Loader2 } from 'lucide-react';
import { HouseholdPicker } from '@/components/bills/HouseholdPicker';
import { FileDropArea } from '@/components/common/FileDropArea';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { STATEMENT_ACCEPT } from '@/const/bankImports';
import { useActiveHouseholdId } from '@/contexts/HouseholdContext';
import { bankImportPath } from '@/lib/bankImportPath';
import { StatementUploadProblem } from './StatementUploadProblem';
import { useStatementUpload } from './useStatementUpload';

interface BankImportDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

/** Uploads a bank statement and opens its import. Stays mounted while closed,
 *  so a countdown goes on. */
export function BankImportDialog({
  open,
  onOpenChange,
}: BankImportDialogProps): ReactElement {
  const { t } = useTranslation(['bankImports', 'common']);
  const navigate = useNavigate();
  const hid = useActiveHouseholdId();
  const { upload, cancel, reset, isUploading, problem, secondsLeft } =
    useStatementUpload((id, sentHid) => {
      onOpenChange(false);
      void navigate(bankImportPath(id, sentHid));
    });

  // A problem belongs to one opening of the dialog and one budget: the server
  // looks for a repeated file in each budget separately.
  const [shown, setShown] = useState({ open, hid });
  if (shown.open !== open || shown.hid !== hid) {
    setShown({ open, hid });
    reset();
  }

  const keepOpen = (e: Event): void => {
    if (isUploading) e.preventDefault();
  };
  const reading = t('bankImports:dialog.reading');

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        hideCloseButton={isUploading}
        onEscapeKeyDown={keepOpen}
        onInteractOutside={keepOpen}
        // Otherwise the browser opens a file dropped beside the area.
        onDragOver={(e) => e.preventDefault()}
        onDrop={(e) => e.preventDefault()}
      >
        <DialogHeader>
          <DialogTitle>{t('bankImports:dialog.title')}</DialogTitle>
          <DialogDescription>
            {t('bankImports:dialog.description')}
          </DialogDescription>
        </DialogHeader>

        <HouseholdPicker
          disabled={isUploading}
          emptyText={t('bankImports:dialog.noBudget')}
        />
        <FileDropArea
          accept={STATEMENT_ACCEPT}
          disabled={hid === null || isUploading || secondsLeft > 0}
          icon={
            isUploading ? (
              <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
            ) : (
              <FileText className="h-8 w-8 text-muted-foreground" />
            )
          }
          title={isUploading ? reading : t('bankImports:dialog.drop')}
          hint={isUploading ? undefined : t('bankImports:dialog.constraints')}
          onFiles={([file]) => {
            if (file && hid !== null) upload(hid, file);
          }}
        />
        <p role="status" className="sr-only">
          {isUploading && reading}
        </p>
        {problem && (
          <StatementUploadProblem
            problem={problem}
            secondsLeft={secondsLeft}
            hid={hid}
            onOpenImport={() => onOpenChange(false)}
          />
        )}

        {isUploading && (
          <DialogFooter>
            <Button type="button" variant="outline" onClick={cancel}>
              {t('common:actions.cancel')}
            </Button>
          </DialogFooter>
        )}
      </DialogContent>
    </Dialog>
  );
}
