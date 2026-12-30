import type { ReactElement } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Alert } from '@/components/ui/alert';
import { bankImportPath } from '@/lib/bankImportPath';
import type { StatementProblem } from './useStatementUpload';

interface StatementUploadProblemProps {
  problem: StatementProblem;
  secondsLeft: number;
  /** The budget the statement was sent to. */
  hid: string | null;
  onOpenImport: () => void;
}

export function StatementUploadProblem({
  problem,
  secondsLeft,
  hid,
  onOpenImport,
}: StatementUploadProblemProps): ReactElement {
  const { t } = useTranslation('bankImports');
  const text =
    problem.kind === 'already_imported'
      ? t(`problem.already_imported.${problem.status}`)
      : t(`problem.${problem.kind}`, { seconds: secondsLeft });

  return (
    // Only additions: a countdown must not be read out every second.
    <Alert variant="destructive" role="alert" aria-relevant="additions">
      <p>{text}</p>
      {problem.kind === 'already_imported' && hid !== null && (
        <Link
          to={bankImportPath(problem.importId, hid)}
          onClick={onOpenImport}
          className="font-medium underline underline-offset-4"
        >
          {t('dialog.openImport')}
        </Link>
      )}
    </Alert>
  );
}
