import type { ReactElement } from 'react';
import { useTranslation } from 'react-i18next';
import type { LimitReport } from '@/types/limitReport';
import { LimitReportRow } from './LimitReportRow';

/** The total row, or a note when no category could be counted in it. */
export function ReportTotal({ report }: { report: LimitReport }): ReactElement {
  const { t } = useTranslation('limits');
  const missing = report.categories.filter((c) => c.limit === null).length;
  // Every limit lacks an exchange rate: the server's total is all zeros.
  if (missing === report.categories.length) {
    return (
      <p className="text-sm text-muted-foreground">{t('report.totalNone')}</p>
    );
  }
  return (
    <>
      <LimitReportRow
        total
        name={t('report.total')}
        figures={report.total}
        currency={report.currency}
      />
      {missing > 0 && (
        <p className="text-sm text-muted-foreground">
          {t('report.totalMissing', { count: missing })}
        </p>
      )}
    </>
  );
}
