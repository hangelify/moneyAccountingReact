import type { ReactElement } from 'react';
import { useTranslation } from 'react-i18next';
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
    <p
      role="status"
      className="rounded-md bg-muted px-3 py-2 text-sm text-muted-foreground"
    >
      {bill.parse_error_message ?? t('failed.detailBanner')}
    </p>
  );
}
