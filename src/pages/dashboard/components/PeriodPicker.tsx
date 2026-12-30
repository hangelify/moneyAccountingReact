import type { ReactElement } from 'react';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { DateRangePicker } from '@/components/common/DateRangePicker';
import { PeriodStepper } from '@/components/common/PeriodStepper';
import { SegmentedTabs } from '@/components/ui/segmented-tabs';
import { SPENDING_PERIODS } from '@/const/dashboard';
import { addDays } from '@/lib/isoDate';
import { useMediaQuery } from '@/lib/useMediaQuery';
import { cn } from '@/lib/utils';
import type {
  SpendingBreakdownParams,
  SpendingPeriod,
} from '@/types/dashboard';
import {
  canGoNext,
  localIsoDate,
  shiftParams,
  validateCustomRange,
  type DateRange,
} from '@/lib/period';

const CUSTOM_DEBOUNCE_MS = 400;

export interface PeriodPickerProps {
  params: SpendingBreakdownParams;
  range: DateRange;
  label: string;
  onChange: (p: SpendingBreakdownParams) => void;
}

export function PeriodPicker({
  params,
  range,
  label,
  onChange,
}: PeriodPickerProps): ReactElement {
  const { t } = useTranslation('dashboard');
  // Desktop: separate buttons. Phone: one segmented row that fits all six.
  const isDesktop = useMediaQuery('(min-width: 768px)');

  const pick = (period: SpendingPeriod): void => {
    if (period === params.period) return;
    if (period === 'custom') {
      onChange({ period, from: range.start, to: addDays(range.end, -1) });
    } else {
      const anchor = params.period === 'custom' ? params.from : localIsoDate();
      onChange({ period, anchor });
    }
  };

  return (
    <div className="flex flex-col gap-3">
      {/* One toolbar on desktop: range type on the left, range value on the
          right. On mobile it wraps into two rows. */}
      <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
        {isDesktop ? (
          <div className="flex gap-2">
            {SPENDING_PERIODS.map((p) => {
              const selected = p === params.period;
              return (
                <button
                  key={p}
                  type="button"
                  aria-pressed={selected}
                  className={cn(
                    'inline-flex h-8 items-center justify-center whitespace-nowrap rounded-md border px-3 text-sm font-medium shadow-sm transition-colors focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring',
                    selected
                      ? 'border-primary bg-primary text-primary-foreground'
                      : 'border-input bg-background text-foreground hover:bg-accent'
                  )}
                  onClick={() => pick(p)}
                >
                  {t(`period.${p}`)}
                </button>
              );
            })}
          </div>
        ) : (
          <SegmentedTabs
            fullWidth
            aria-label={t('periodType')}
            items={SPENDING_PERIODS.map((p) => ({
              value: p,
              label: t(`period.${p}`),
            }))}
            value={params.period}
            onValueChange={pick}
          />
        )}

        <PeriodStepper
          label={label}
          onPrev={() => onChange(shiftParams(params, range, -1))}
          onNext={() => onChange(shiftParams(params, range, 1))}
          nextDisabled={!canGoNext(range)}
          prevLabel={t('previous')}
          nextLabel={t('next')}
        />
      </div>

      {params.period === 'custom' && (
        <CustomRange from={params.from} to={params.to} onChange={onChange} />
      )}
    </div>
  );
}

function CustomRange({
  from,
  to,
  onChange,
}: {
  from: string;
  to: string;
  onChange: (p: SpendingBreakdownParams) => void;
}): ReactElement {
  const { t } = useTranslation('dashboard');
  const [draft, setDraft] = useState({ from, to });
  // Follow outside changes (prev/next, back button) without remounting, so
  // the focused input survives our own debounced commits.
  const [synced, setSynced] = useState({ from, to });
  if (synced.from !== from || synced.to !== to) {
    setSynced({ from, to });
    if (draft.from !== from || draft.to !== to) setDraft({ from, to });
  }
  const error =
    draft.from && draft.to ? validateCustomRange(draft.from, draft.to) : null;

  useEffect(() => {
    if (!draft.from || !draft.to || error) return;
    if (draft.from === from && draft.to === to) return;
    const id = setTimeout(() => {
      onChange({ period: 'custom', from: draft.from, to: draft.to });
    }, CUSTOM_DEBOUNCE_MS);
    return () => clearTimeout(id);
  }, [draft, error, from, to, onChange]);

  return (
    <div className="flex flex-col gap-1">
      <DateRangePicker
        from={draft.from || null}
        to={draft.to || null}
        onChange={(next) =>
          setDraft({ from: next.from ?? '', to: next.to ?? '' })
        }
      />
      {/* DateRangePicker already reports an end before the start. */}
      {error === 'tooLong' && (
        <p className="text-sm text-destructive">{t('customErrors.tooLong')}</p>
      )}
    </div>
  );
}
