import { useId, useState, type ReactElement } from 'react';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ui/button';
import { formatAmount } from '@/lib/format';
import { cn } from '@/lib/utils';
import { monthLabel, monthRange, type HistoryEntry } from './limitHistory';

interface LimitHistoryProps {
  name: string;
  /** Newest first. */
  entries: HistoryEntry[];
  /** Whether the row's summary shows a limit; if not, a single entry is still worth showing. */
  hasCurrentLimit: boolean;
}

/**
 * A collapsible list of a category's past limits; hidden when it would only
 * repeat the limit already shown in the row.
 */
export function LimitHistory({
  name,
  entries,
  hasCurrentLimit,
}: LimitHistoryProps): ReactElement | null {
  const { t, i18n } = useTranslation('limits');
  const [open, setOpen] = useState(false);
  const listId = useId();

  if (entries.length <= (hasCurrentLimit ? 1 : 0)) return null;

  const lang = i18n.language;
  const interval = (entry: HistoryEntry): string =>
    entry.lastMonth === null
      ? t('history.since', { month: monthLabel(entry.from, lang) })
      : monthRange(entry.from, entry.lastMonth, lang);

  const detail = (entry: HistoryEntry): string => {
    if (entry.kind === 'gap') return t('history.gap');
    const { amount, currency, period_type } = entry.limit;
    const per = t(`per.${period_type}`);
    return `${formatAmount(amount, currency, lang)} ${per}`;
  };

  return (
    <div>
      <Button
        type="button"
        variant="ghost"
        size="sm"
        aria-expanded={open}
        aria-controls={listId}
        aria-label={t('history.toggleLabel', { name })}
        onClick={() => {
          setOpen((o) => !o);
        }}
      >
        {t('history.toggle')}
      </Button>
      <ul id={listId} hidden={!open} className="space-y-1 pl-3 text-sm">
        {entries.map((entry) => (
          <li
            key={`${entry.kind}-${entry.from}`}
            className={cn(entry.kind === 'gap' && 'text-muted-foreground')}
          >
            {interval(entry)} · {detail(entry)}
          </li>
        ))}
      </ul>
    </div>
  );
}
