import type { ReactElement } from 'react';
import { useEffect, useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { Link, useSearchParams } from 'react-router-dom';
import { ApiError } from '@/auth/apiError';
import { isHouseholdForbidden } from '@/auth/isHouseholdForbidden';
import { Card } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { useActiveHouseholdId } from '@/contexts/HouseholdContext';
import { useCategoryGroupsQuery } from '@/hooks/useCategoryGroups';
import { useCategoryLimitsQuery } from '@/hooks/useCategoryLimits';
import { useLimitReport } from '@/hooks/useLimitReport';
import {
  clampLimitPeriodStart,
  formatPeriod,
  limitPeriodStart,
  periodTiming,
  todayUtcIsoDate,
  type LimitPeriodType,
} from '@/lib/limitPeriods';
import { cn } from '@/lib/utils';
import type { LimitReport } from '@/types/limitReport';
import { RefetchErrorAlert } from '../components/RefetchErrorAlert';
import { UnconvertedNote } from '../components/UnconvertedNote';
import { useCarryOverLine } from './useCarryOverLine';
import { LimitPeriodControls } from './LimitPeriodControls';
import { ReportLimitItem } from './ReportLimitItem';
import { ReportSkeleton } from './ReportSkeleton';
import { OtherSpending } from './OtherSpending';
import { ReportTotal } from './ReportTotal';
import { toReportRows, type ReportLimitRow } from './reportRows';
import {
  defaultLimitType,
  parseLimitReportSearchParams,
  toLimitReportSearchParams,
} from './limitReportSearchParams';

/** Route element for `/dashboard/limits`. */
export function LimitsReportTab(): ReactElement {
  const hid = useActiveHouseholdId();
  return hid === null ? <ReportSkeleton /> : <LimitsReport hid={hid} />;
}

/** The period to show for a URL date; one past the next period (e.g. a
 *  hand-edited URL) falls back to today's. */
function reportPeriod(
  type: LimitPeriodType,
  date: string | null
): { type: LimitPeriodType; date: string } {
  const today = todayUtcIsoDate();
  const start = limitPeriodStart(type, date ?? today);
  return { type, date: clampLimitPeriodStart(type, start, today) };
}

function LimitsReport({ hid }: { hid: string }): ReactElement | null {
  const { t, i18n } = useTranslation('limits');
  const [searchParams, setSearchParams] = useSearchParams();
  const search = searchParams.toString();
  const parsed = useMemo(
    () => parseLimitReportSearchParams(new URLSearchParams(search)),
    [search]
  );
  const limitsQuery = useCategoryLimitsQuery(hid);
  const limits = limitsQuery.data;
  // A failed list still lets the report load, as monthly.
  const fallbackType = limitsQuery.isError ? 'MONTHLY' : null;
  const type: LimitPeriodType | null =
    parsed.type ?? (limits ? defaultLimitType(limits) : fallbackType);
  const period = type === null ? null : reportPeriod(type, parsed.date);
  const start = period?.date ?? null;

  useEffect(() => {
    if (start === null) return; // the default type is not known yet
    if (parsed.invalid || (parsed.date !== null && parsed.date !== start)) {
      setSearchParams(
        toLimitReportSearchParams({
          type: parsed.type,
          date: parsed.date === null ? null : start,
        }),
        { replace: true }
      );
    }
  }, [parsed, start, setSearchParams]);

  const query = useLimitReport(period);

  useEffect(() => {
    if (query.error instanceof ApiError && query.error.status === 400) {
      // The controls only send valid periods, so a 400 is a bug.
      console.error('limits report rejected params', type, start, query.error);
    }
  }, [query.error, type, start]);

  if (isHouseholdForbidden(query.error)) return null; // the provider redirects
  if (period === null || query.isPending) {
    return <ReportSkeleton />;
  }

  const { type: ptype, date: pstart } = period;
  const emptyText =
    limits?.length === 0
      ? null
      : t(`report.emptyType_${ptype}`, {
          period: formatPeriod(ptype, pstart, i18n.language),
        });

  return (
    <Card asChild padding="lg" className="flex flex-col gap-4">
      <section>
        <LimitPeriodControls
          type={ptype}
          start={pstart}
          hid={hid}
          onChange={(p) => setSearchParams(toLimitReportSearchParams(p))}
        />
        <div
          role="tabpanel"
          id="limit-period-panel"
          aria-labelledby={`limit-period-tab-${ptype}`}
          className="border-t pt-5"
        >
          {query.data ? (
            <ReportBody
              report={query.data}
              hid={hid}
              emptyText={emptyText}
              stale={query.isPlaceholderData}
              failed={query.isError}
              onRetry={() => void query.refetch()}
            />
          ) : (
            <ErrorBox onRetry={() => void query.refetch()} />
          )}
        </div>
      </section>
    </Card>
  );
}

interface ReportBodyProps {
  report: LimitReport;
  hid: string;
  /** Null when the budget has no limits at all. */
  emptyText: string | null;
  stale: boolean;
  failed: boolean;
  onRetry: () => void;
}

function ReportBody({
  report,
  hid,
  emptyText,
  stale,
  failed,
  onRetry,
}: ReportBodyProps): ReactElement {
  const carryLine = useCarryOverLine(report, hid);
  const { i18n } = useTranslation('limits');
  const rows = toReportRows(report);
  const hasGroups = rows.some((r) => r.target.type === 'group');
  // Only to mark lines moved to a group by hand; the report does not wait.
  const groupList = useCategoryGroupsQuery(hid, hasGroups).data;
  const membersOf = (groupId: string): ReadonlySet<string> | null => {
    const group = groupList?.groups.find((g) => g.id === groupId);
    return group ? new Set(group.categories.map((c) => c.id)) : null;
  };
  const past =
    periodTiming(report.period_type, report.start, todayUtcIsoDate()).kind ===
    'past';
  // Same-type carry-over keeps the plain breakdown (HAN-148).
  const carriedFromLabel = (r: ReportLimitRow): string | undefined => {
    const from = r.carried_from;
    if (from === null || from.period_type === report.period_type) {
      return undefined;
    }
    return formatPeriod(from.period_type, from.period_start, i18n.language);
  };

  return (
    <div
      className={cn(
        'flex flex-col gap-4 transition-opacity',
        stale && 'opacity-60'
      )}
    >
      {failed && <ErrorBox onRetry={onRetry} banner />}
      {rows.length === 0 ? (
        <Empty hid={hid} text={emptyText} />
      ) : (
        <>
          {rows.map((r) => (
            <ReportLimitItem
              key={r.limit_id}
              row={r}
              report={report}
              members={
                r.target.type === 'group' ? membersOf(r.target.id) : null
              }
              past={past}
              carryLine={carryLine}
              carriedFromLabel={carriedFromLabel(r)}
            />
          ))}
          <ReportTotal report={report} rows={rows} />
        </>
      )}
      {report.other_spent > 0 && <OtherSpending report={report} />}
      <UnconvertedNote buckets={report.unconverted} />
    </div>
  );
}

function Empty({
  hid,
  text,
}: {
  hid: string;
  text: string | null;
}): ReactElement {
  const { t } = useTranslation('limits');
  return (
    <div className="flex flex-col items-center gap-3 py-6 text-center">
      <p className="text-muted-foreground">{text ?? t('report.emptyNone')}</p>
      {text === null && (
        <Button asChild variant="outline">
          <Link to={`/households/${hid}/limits`}>{t('report.setLimits')}</Link>
        </Button>
      )}
    </div>
  );
}

function ErrorBox({
  onRetry,
  banner = false,
}: {
  onRetry: () => void;
  banner?: boolean;
}): ReactElement {
  const { t } = useTranslation('limits');
  if (banner) {
    return (
      <RefetchErrorAlert
        text={t('report.error')}
        retryLabel={t('report.retry')}
        onRetry={onRetry}
      />
    );
  }
  return (
    <div className="flex flex-col items-center gap-3 py-10 text-center">
      <span className="text-muted-foreground">{t('report.error')}</span>
      <Button type="button" variant="outline" onClick={onRetry}>
        {t('report.retry')}
      </Button>
    </div>
  );
}
