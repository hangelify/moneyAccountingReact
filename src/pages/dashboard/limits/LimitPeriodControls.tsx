import type { ReactElement } from 'react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';
import { PeriodStepper } from '@/components/common/PeriodStepper';
import { Button } from '@/components/ui/button';
import { SegmentedTabs } from '@/components/ui/segmented-tabs';
import { formatLongDate } from '@/lib/format';
import {
  LIMIT_PERIOD_TYPES,
  canGoNextLimitPeriod,
  formatPeriod,
  limitPeriodStart,
  periodTiming,
  shiftLimitPeriod,
  todayUtcIsoDate,
  type LimitPeriodType,
} from '@/lib/limitPeriods';

export interface LimitPeriodControlsProps {
  type: LimitPeriodType;
  start: string;
  hid: string;
  onChange: (p: { type: LimitPeriodType; date: string }) => void;
  today?: string;
}

/** Period-type tabs, prev/next stepper, days-left caption and a link to the
 *  limits settings. */
export function LimitPeriodControls({
  type,
  start,
  hid,
  onChange,
  today = todayUtcIsoDate(),
}: LimitPeriodControlsProps): ReactElement {
  const { t, i18n } = useTranslation('limits');
  const timing = periodTiming(type, start, today);

  return (
    <div className="flex flex-col gap-3 md:flex-row md:items-start md:justify-between">
      <SegmentedTabs
        aria-label={t('report.periodType')}
        idPrefix="limit-period"
        items={LIMIT_PERIOD_TYPES.map((v) => ({
          value: v,
          label: t(`period.${v}`),
        }))}
        value={type}
        onValueChange={(v) =>
          onChange({ type: v, date: limitPeriodStart(v, today) })
        }
      />
      <div className="flex flex-col gap-1 md:items-end">
        <PeriodStepper
          label={formatPeriod(type, start, i18n.language)}
          prevLabel={t('report.previous')}
          nextLabel={t('report.next')}
          onPrev={() =>
            onChange({ type, date: shiftLimitPeriod(type, start, -1) })
          }
          onNext={() =>
            onChange({ type, date: shiftLimitPeriod(type, start, 1) })
          }
          nextDisabled={!canGoNextLimitPeriod(type, start, today)}
        />
        {timing.kind === 'current' && (
          <p className="text-sm text-muted-foreground">
            {t('report.daysLeft', { count: timing.daysLeft })}
          </p>
        )}
        {timing.kind === 'future' && (
          <p className="text-sm text-muted-foreground">
            {t('report.planned', {
              date: formatLongDate(start, i18n.language),
            })}
          </p>
        )}
        <Button asChild variant="link" size="sm" className="h-auto p-0">
          <Link to={`/households/${hid}/limits`}>{t('report.configure')}</Link>
        </Button>
      </div>
    </div>
  );
}
