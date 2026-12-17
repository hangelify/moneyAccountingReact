import type { KeyboardEvent, ReactElement } from 'react';
import { useTranslation } from 'react-i18next';
import type { TFunction } from 'i18next';
import { Button } from '@/components/ui/button';
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from '@/components/ui/form';
import { Input } from '@/components/ui/input';
import { Select } from '@/components/ui/select';
import type { LimitSaveConflict } from '@/api/limitConflicts';
import {
  LIMIT_PERIOD_TYPES,
  formatPeriod,
  todayUtcIsoDate,
  type LimitPeriodType,
} from '@/lib/limitPeriods';
import type { LimitTarget, SpendingLimit } from '@/types/categoryLimits';
import { SaveButton } from '../SaveButton';
import { LimitConflictDialog } from './LimitConflictDialog';
import { limitHint, type LimitHint } from './limitHint';
import { useLimitForm, type LimitFormApi } from './useLimitForm';

interface LimitFormProps {
  hid: string;
  target: LimitTarget;
  current: SpendingLimit | null;
  /** The target's versions from history; empty when it is not loaded. */
  past: SpendingLimit[];
  currency: string;
  /** `true` after a save, `false` on cancel or when the limit is gone. */
  onDone: (saved: boolean) => void;
}

/** Inline form of one limit, of a category or of a group, with what saving would change. */
export function LimitForm({
  hid,
  target,
  current,
  past,
  currency,
  onDone,
}: LimitFormProps): ReactElement {
  const { t, i18n } = useTranslation('limits');
  const {
    form,
    submit,
    periodType,
    pending,
    unchanged,
    conflict,
    replace,
    confirmReplace,
    cancelReplace,
  } = useLimitForm(hid, target, current, onDone);
  const hint = limitHint(periodType, current, todayUtcIsoDate(), past);

  const onKeyDown = (e: KeyboardEvent): void => {
    // Esc in the dialog bubbles here through the portal: it closes only that.
    if (e.key === 'Escape' && replace === null) onDone(false);
  };

  return (
    <div onKeyDown={onKeyDown}>
      <Form form={form} onSubmit={submit} className="space-y-2">
        <div className="flex flex-wrap items-start gap-2">
          <div className="flex w-full gap-2 sm:w-auto">
            <AmountField
              form={form}
              currency={currency}
              targetName={target.name}
              disabled={pending}
            />
            <PeriodField form={form} disabled={pending} />
          </div>
          <div className="flex gap-2">
            <SaveButton size="default" disabled={unchanged} pending={pending}>
              {t('form.save')}
            </SaveButton>
            <Button
              type="button"
              variant="ghost"
              onClick={() => {
                onDone(false);
              }}
            >
              {t('form.cancel')}
            </Button>
          </div>
        </div>
        <p aria-live="polite" className="text-xs text-muted-foreground">
          {hintText(hint, periodType, t, i18n.language)}
        </p>
        {conflict !== null && (
          <p role="alert" className="text-sm font-medium text-destructive">
            {conflictText(conflict, target.type, t)}
          </p>
        )}
      </Form>
      {replace !== null && (
        <LimitConflictDialog
          target={target}
          replace={replace}
          onConfirm={confirmReplace}
          onCancel={cancelReplace}
        />
      )}
    </div>
  );
}

function AmountField({
  form,
  currency,
  targetName,
  disabled,
}: {
  form: LimitFormApi;
  currency: string;
  targetName: string;
  disabled: boolean;
}): ReactElement {
  const { t } = useTranslation('limits');
  return (
    <FormField
      control={form.control}
      name="amount"
      render={({ field }) => (
        <FormItem className="min-w-0 flex-1 space-y-0 sm:w-40 sm:flex-none">
          <FormLabel className="sr-only">{t('form.amount')}</FormLabel>
          <div className="flex items-center gap-1">
            <FormControl>
              <Input
                inputMode="decimal"
                autoComplete="off"
                autoFocus
                aria-description={targetName}
                disabled={disabled}
                {...field}
              />
            </FormControl>
            <span className="text-sm text-muted-foreground">{currency}</span>
          </div>
          <FormMessage className="mt-1" />
        </FormItem>
      )}
    />
  );
}

function PeriodField({
  form,
  disabled,
}: {
  form: LimitFormApi;
  disabled: boolean;
}): ReactElement {
  const { t } = useTranslation('limits');
  return (
    <FormField
      control={form.control}
      name="period_type"
      render={({ field }) => (
        <FormItem className="w-36 shrink-0 space-y-0">
          <FormLabel className="sr-only">{t('form.period')}</FormLabel>
          <FormControl>
            <Select disabled={disabled} {...field}>
              {LIMIT_PERIOD_TYPES.map((type) => (
                <option key={type} value={type}>
                  {t(`period.${type}`)}
                </option>
              ))}
            </Select>
          </FormControl>
        </FormItem>
      )}
    />
  );
}

/** "first", "first and second", or "first to last". */
function joinPeriods(labels: string[], t: TFunction<'limits'>): string {
  const first = labels[0] ?? '';
  const last = labels[labels.length - 1] ?? '';
  if (labels.length <= 1) return first;
  if (labels.length === 2) return t('hint.two', { first, second: last });
  return t('hint.range', { first, last });
}

function conflictText(
  conflict: LimitSaveConflict,
  type: LimitTarget['type'],
  t: TFunction<'limits'>
): string {
  if (conflict.kind === 'exists') {
    return t(type === 'group' ? 'errors.exists_group' : 'errors.exists');
  }
  return t(`errors.${conflict.reason}`);
}

/** "Applies from Q4 2026. …", the past periods that lose their limit and what
 *  happens to the old balance. */
function hintText(
  hint: LimitHint,
  newType: LimitPeriodType,
  t: TFunction<'limits'>,
  lang: string
): string {
  const newStart = formatPeriod(newType, hint.start, lang);
  const parts = [t('hint.from', { period: newStart })];
  if (hint.lostPeriods !== null) {
    const { type, runs } = hint.lostPeriods;
    const periods = runs
      .map((run) =>
        joinPeriods(
          run.map((s) => formatPeriod(type, s, lang)),
          t
        )
      )
      .join(', ');
    parts.push(t(`hint.lost_${type}`, { periods }));
  }
  if (hint.carry?.kind === 'seam') {
    const { type, start } = hint.carry.from;
    parts.push(
      t('hint.carry', { from: formatPeriod(type, start, lang), to: newStart })
    );
  } else if (hint.carry?.kind === 'break') {
    parts.push(t('hint.carryBreaks'));
  }
  return parts.join(' ');
}
