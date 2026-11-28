import type { ReactElement } from 'react';
import { useEffect, useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { Link, useSearchParams } from 'react-router-dom';
import { ApiError } from '@/auth/apiError';
import { isHouseholdForbidden } from '@/auth/isHouseholdForbidden';
import { Button } from '@/components/ui/button';
import { useActiveHouseholdId } from '@/contexts/HouseholdContext';
import { useCategoryLimitsQuery } from '@/hooks/useCategoryLimits';
import { useLimitReport } from '@/hooks/useLimitReport';
import { formatAmount } from '@/lib/format';
import {
  clampLimitPeriodStart,
  formatPeriod,
  limitPeriodStart,
  todayUtcIsoDate,
  type LimitPeriodType,
} from '@/lib/limitPeriods';
import { cn } from '@/lib/utils';
import type { CategoryLimit } from '@/types/categoryLimits';
import type { LimitReport } from '@/types/limitReport';
import { UnconvertedNote } from '../components/UnconvertedNote';
import { useCarryOverLine } from './useCarryOverLine';
import { LimitPeriodControls } from './LimitPeriodControls';
import { LimitReportRow } from './LimitReportRow';
import { ReportTotal } from './ReportTotal';
import { sortReportCategories } from './limitLevel';
import {
  defaultLimitType,
  parseLimitReportSearchParams,
  toLimitReportSearchParams,
} from './limitReportSearchParams';

/** Route element for `/dashboard/limits`. */
export function LimitsReportTab(): ReactElement {
  const hid = useActiveHouseholdId();
  return hid === null ? <Skeleton /> : <LimitsReport hid={hid} />;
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
    return <Skeleton />;
  }

  const { type: ptype, date: pstart } = period;
  const emptyText =
    limits?.length === 0
      ? null
      : t(`report.emptyType_${ptype}`, {
          period: formatPeriod(ptype, pstart, i18n.language),
        });

  return (
    <section className="flex flex-col gap-4 rounded-lg border bg-card p-4 sm:p-6">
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
            limits={limits}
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
  );
}

interface ReportBodyProps {
  report: LimitReport;
  hid: string;
  /** Limits in force today; undefined while loading or after an error. */
  limits: CategoryLimit[] | undefined;
  /** Null when the budget has no limits at all. */
  emptyText: string | null;
  stale: boolean;
  failed: boolean;
  onRetry: () => void;
}

function ReportBody({
  report,
  hid,
  limits,
  emptyText,
  stale,
  failed,
  onRetry,
}: ReportBodyProps): ReactElement {
  const { t, i18n } = useTranslation('limits');
  const carryLine = useCarryOverLine(report, hid, limits);

  return (
    <div
      className={cn(
        'flex flex-col gap-4 transition-opacity',
        stale && 'opacity-60'
      )}
    >
      {failed && <ErrorBox onRetry={onRetry} banner />}
      {report.categories.length === 0 ? (
        <Empty hid={hid} text={emptyText} />
      ) : (
        <>
          {sortReportCategories(report.categories).map((c) => (
            <LimitReportRow
              key={c.limit_id}
              name={c.category_name}
              figures={c}
              currency={report.currency}
              archived={c.category_archived}
              {...(c.limit === null && {
                noRate: { amount: c.limit_amount, currency: c.limit_currency },
              })}
              unconvertedLines={c.unconverted_lines}
              carryIncomplete={c.carry_incomplete}
              footer={carryLine(c)}
            />
          ))}
          <ReportTotal report={report} />
        </>
      )}
      {report.other_spent > 0 && (
        <div className="text-sm text-muted-foreground">
          <p>
            {t('report.other', {
              amount: formatAmount(
                report.other_spent,
                report.currency,
                i18n.language
              ),
            })}
          </p>
          <p>{t('report.otherHint')}</p>
        </div>
      )}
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
  return (
    <div
      className={
        banner
          ? 'flex items-center justify-between gap-3 rounded-md border border-destructive/40 bg-destructive/5 px-3 py-2 text-sm'
          : 'flex flex-col items-center gap-3 py-10 text-center'
      }
    >
      <span className={banner ? undefined : 'text-muted-foreground'}>
        {t('report.error')}
      </span>
      <Button
        type="button"
        size={banner ? 'sm' : undefined}
        variant="outline"
        onClick={onRetry}
      >
        {t('report.retry')}
      </Button>
    </div>
  );
}

function Skeleton(): ReactElement {
  return (
    <div className="flex animate-pulse flex-col gap-5" aria-busy="true">
      {[0, 1, 2].map((i) => (
        <div key={i} className="space-y-2">
          <div className="h-4 w-1/3 rounded bg-muted" />
          <div className="h-2 w-full rounded-full bg-muted" />
        </div>
      ))}
    </div>
  );
}
