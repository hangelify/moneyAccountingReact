import type { ReactElement } from 'react';
import { useTranslation } from 'react-i18next';
import { Alert } from '@/components/ui/alert';
import type { BillDetailResponseDto } from '@/types/bills';

export interface FailedBillNoticeProps {
  bill: Pick<BillDetailResponseDto, 'parse_error_message'>;
}

// Above the form of a failed receipt: why it could not be read.
export function FailedBillNotice({
  bill,
}: FailedBillNoticeProps): ReactElement {
  const { t } = useTranslation('bills');

  return (
    <Alert role="status">
      {bill.parse_error_message ?? t('failed.detailBanner')}
    </Alert>
  );
}
