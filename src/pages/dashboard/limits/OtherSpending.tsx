import type { ReactElement } from 'react';
import { Trans, useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';
import { formatAmount } from '@/lib/format';
import type { LimitReport } from '@/types/limitReport';
import { billsLinkForOutsideLimits } from './billsLink';

/** Spending in categories without a limit of the report's period type; the
 *  amount links to those bills. */
export function OtherSpending({
  report,
}: {
  report: LimitReport;
}): ReactElement {
  const { t, i18n } = useTranslation('limits');
  return (
    <div className="text-sm text-muted-foreground">
      <p>
        <Trans
          t={t}
          i18nKey="report.other"
          values={{
            amount: formatAmount(
              report.other_spent,
              report.currency,
              i18n.language
            ),
          }}
          components={{
            bills: (
              <Link
                to={billsLinkForOutsideLimits(
                  report.period_type,
                  report.start,
                  report.end
                )}
                className="underline decoration-muted-foreground/50 underline-offset-4 hover:decoration-current"
              />
            ),
          }}
        />
      </p>
      <p>{t('report.otherHint')}</p>
    </div>
  );
}
