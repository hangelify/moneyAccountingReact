import type { ReactElement, ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';
import { formatAmount, formatSignedAmount } from '@/lib/format';
import { cn } from '@/lib/utils';
import type { LimitReportFigures } from '@/types/limitReport';
import { barPercent, limitLevel } from './limitLevel';

interface LimitReportRowProps {
  name: string;
  figures: LimitReportFigures;
  /** The budget's currency. */
  currency: string;
  archived?: boolean;
  /** The limit is in a currency with no exchange rate to the budget's. */
  noRate?: { amount: number; currency: string };
  unconvertedLines?: number;
  /** Carry-over was computed from incomplete data. */
  carryIncomplete?: boolean;
  /** The period the carry-over came from, when it is of another type. */
  carriedFromLabel?: string | undefined;
  /** Rendered last, e.g. the carry-over line. */
  footer?: ReactNode;
  /** The summary row: bold name, top border. */
  total?: boolean;
  /** Where the name leads: the category's bills for the period. */
  href?: string | undefined;
}

const FILL = {
  ok: 'bg-success',
  warning: 'bg-warning',
  over: 'bg-destructive',
} as const;

interface LimitBarProps {
  name: string;
  level: keyof typeof FILL;
  fill: number;
  now: number | undefined;
  valueText: string;
}

function LimitBar({
  name,
  level,
  fill,
  now,
  valueText,
}: LimitBarProps): ReactElement {
  return (
    <div
      role="progressbar"
      aria-label={name}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={now}
      aria-valuetext={valueText}
      className="h-2 w-full overflow-hidden rounded-full bg-muted"
    >
      <div
        className={cn('h-full rounded-full', FILL[level])}
        style={{ width: `${String(fill)}%` }}
      />
    </div>
  );
}

interface RowHeaderProps {
  name: string;
  archived: boolean;
  total: boolean;
  percentText: string | null;
  href: string | undefined;
}

function RowHeader({
  name,
  archived,
  total,
  percentText,
  href,
}: RowHeaderProps): ReactElement {
  const { t } = useTranslation('limits');
  const nameClass = cn('truncate', total && 'font-bold');
  return (
    <div className="flex items-baseline justify-between gap-3">
      <span className="flex min-w-0 items-baseline gap-2">
        {href ? (
          <Link
            to={href}
            className={cn(
              nameClass,
              'underline decoration-muted-foreground/50 underline-offset-4 hover:decoration-current'
            )}
          >
            {name}
          </Link>
        ) : (
          <span className={nameClass}>{name}</span>
        )}
        {archived && (
          <span className="shrink-0 rounded bg-muted px-1.5 py-0.5 text-xs text-muted-foreground">
            {t('row.archived')}
          </span>
        )}
      </span>
      {percentText && <span className="shrink-0 text-sm">{percentText}</span>}
    </div>
  );
}

interface RowNotesProps {
  noRate: { amount: number; currency: string } | undefined;
  figures: LimitReportFigures;
  carryIncomplete: boolean;
  carriedFromLabel: string | undefined;
  unconvertedLines: number;
  currency: string;
  money: (value: number, currency?: string) => string;
}

function RowNotes({
  noRate,
  figures,
  carryIncomplete,
  carriedFromLabel,
  unconvertedLines,
  currency,
  money,
}: RowNotesProps): ReactElement {
  const { t, i18n } = useTranslation('limits');
  return (
    <>
      {noRate && (
        <p className="text-sm text-muted-foreground">
          {t('report.noRate', {
            amount: money(noRate.amount, noRate.currency),
          })}
        </p>
      )}
      {figures.carried_in !== 0 &&
        figures.base_limit !== null &&
        figures.limit !== null && (
          <p className="text-sm text-muted-foreground">
            {t(
              carriedFromLabel === undefined
                ? 'report.breakdown'
                : 'report.breakdownFrom',
              {
                limit: money(figures.limit),
                base: money(figures.base_limit),
                carried: formatSignedAmount(
                  figures.carried_in,
                  currency,
                  i18n.language
                ),
                period: carriedFromLabel,
              }
            )}
          </p>
        )}
      {carryIncomplete && (
        <p className="text-sm text-muted-foreground">
          {t('report.carryIncomplete')}
        </p>
      )}
      {unconvertedLines > 0 && (
        <p className="text-sm text-muted-foreground">
          {t('report.unconvertedLines', { count: unconvertedLines })}
        </p>
      )}
    </>
  );
}

/** One category (or the total): spent against the limit, with a progress bar. */
export function LimitReportRow({
  name,
  figures,
  currency,
  archived = false,
  noRate,
  unconvertedLines = 0,
  carryIncomplete = false,
  carriedFromLabel,
  footer,
  total = false,
  href,
}: LimitReportRowProps): ReactElement {
  const { t, i18n } = useTranslation('limits');
  const money = (value: number, cur = currency): string =>
    formatAmount(value, cur, i18n.language);

  const level = limitLevel(figures);
  const fill = barPercent(figures);
  const showBar = !noRate && level !== 'unknown' && fill !== null;
  const percent = noRate ? null : figures.percent;

  let state: string | null = null;
  if (showBar && figures.remaining !== null) {
    state =
      figures.remaining < 0
        ? t('report.over', { amount: money(-figures.remaining) })
        : t('report.left', { amount: money(figures.remaining) });
  }
  const percentText =
    percent === null
      ? null
      : t('report.percent', { value: Math.round(percent) });
  const valueText = [percentText, state].filter(Boolean).join(', ');

  return (
    <div
      className={cn(
        'space-y-1.5 py-3',
        total && 'border-t font-semibold',
        archived && 'text-muted-foreground'
      )}
    >
      <RowHeader
        name={name}
        archived={archived}
        total={total}
        percentText={percentText}
        href={href}
      />

      {showBar && (
        <LimitBar
          name={name}
          level={level}
          fill={fill}
          now={percent === null ? undefined : Math.round(fill)}
          valueText={valueText}
        />
      )}

      <div className="flex justify-between gap-3 text-sm text-muted-foreground">
        <span>
          {showBar && figures.limit !== null
            ? t('report.spentOf', {
                spent: money(figures.spent),
                limit: money(figures.limit),
              })
            : t('report.spent', { amount: money(figures.spent) })}
        </span>
        {state && <span>{state}</span>}
      </div>

      <RowNotes
        noRate={noRate}
        figures={figures}
        carryIncomplete={carryIncomplete}
        carriedFromLabel={carriedFromLabel}
        unconvertedLines={unconvertedLines}
        currency={currency}
        money={money}
      />
      {footer}
    </div>
  );
}
