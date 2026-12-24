import type { ReactElement } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { Copy } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Alert } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import type { PossibleDuplicate } from '@/types/bills';
import { addedBy, shortBillDate } from '../describeDuplicate';
import { useWithActiveHid } from '../useWithActiveHid';

export interface DuplicateOfAlertProps {
  original: PossibleDuplicate;
  onUnmark: () => void;
  busy?: boolean;
}

// Shown on a duplicate: links to its original, which is the counted bill.
export function DuplicateOfAlert({
  original,
  onUnmark,
  busy = false,
}: DuplicateOfAlertProps): ReactElement {
  const { t, i18n } = useTranslation('bills');
  const location = useLocation();
  const withActiveHid = useWithActiveHid();
  return (
    <Alert
      role="status"
      icon={<Copy />}
      className="sm:items-center"
      actions={
        <Button
          type="button"
          size="sm"
          variant="outline"
          disabled={busy}
          onClick={onUnmark}
        >
          {t('duplicates.unmark')}
        </Button>
      }
    >
      <Link
        to={{
          pathname: `../${original.id}`,
          search: withActiveHid(location.search),
        }}
        relative="path"
        className="font-medium underline underline-offset-4"
      >
        {t('duplicates.duplicateOf', {
          name: addedBy(t, original),
          date: shortBillDate(original.bill_date, i18n.language),
        })}
      </Link>
    </Alert>
  );
}
