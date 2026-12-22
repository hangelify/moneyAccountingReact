import type { ReactElement } from 'react';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ui/button';
import { formatSignedAmount } from '@/lib/format';

export interface CarryOverLineProps {
  categoryName: string;
  remaining: number | null;
  carryOver: boolean;
  /** periodTiming(...).kind of the report period; never 'future'. */
  timing: 'past' | 'current';
  /** formatPeriod of `carries_to`; null: the chain ends with this period. */
  nextLabel: string | null;
  currency: string;
  pending: boolean;
  onToggle: (carryOver: boolean) => void;
}

/** Where the period's balance goes, with a button to stop or resume it. */
export function CarryOverLine({
  categoryName,
  remaining,
  carryOver,
  timing,
  nextLabel,
  currency,
  pending,
  onToggle,
}: CarryOverLineProps): ReactElement | null {
  const { t, i18n } = useTranslation('limits');
  // Nothing to carry and nothing to undo.
  if (carryOver && (remaining === null || remaining === 0)) return null;

  // Nowhere to carry to: toggling the mark would change nothing.
  if (nextLabel === null) {
    return (
      <div className="text-sm text-muted-foreground">{t('carry.ends')}</div>
    );
  }

  let text: string;
  if (carryOver && remaining !== null) {
    text = t(timing === 'current' ? 'carry.nextSoFar' : 'carry.next', {
      amount: formatSignedAmount(remaining, currency, i18n.language),
      period: nextLabel,
    });
  } else {
    text = t('carry.stopped', { period: nextLabel });
  }

  return (
    <div className="flex flex-wrap items-center gap-x-2 text-sm text-muted-foreground">
      <span>{text}</span>
      <Button
        type="button"
        variant="link"
        size="sm"
        className="h-auto p-0"
        aria-label={t(carryOver ? 'carry.stopLabel' : 'carry.resumeLabel', {
          name: categoryName,
        })}
        disabled={pending}
        aria-busy={pending}
        onClick={() => onToggle(!carryOver)}
      >
        {t(carryOver ? 'carry.stop' : 'carry.resume')}
      </Button>
    </div>
  );
}
