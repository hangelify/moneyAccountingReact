import { useEffect, useRef, useState, type ReactElement } from 'react';
import { useTranslation } from 'react-i18next';
import type { TFunction } from 'i18next';
import { Pencil, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { formatAmount, formatLongDate } from '@/lib/format';
import { Badge } from '@/components/ui/badge';
import { cn } from '@/lib/utils';
import type { SpendingLimit } from '@/types/categoryLimits';
import { LimitForm } from './LimitForm';
import { LimitHistory } from './LimitHistory';
import type { LimitRowModel, RuleHint } from './limitRows';
import { RemoveLimitDialog } from './RemoveLimitDialog';

interface LimitRowProps {
  hid: string;
  row: LimitRowModel;
  /** The budget's currency. */
  currency: string;
  editing: boolean;
  /** A category inside a group: set in from the group's row. */
  indent?: boolean;
  /** Id for the name element, so a group's section can be named by it. */
  nameId?: string | undefined;
  onEdit: () => void;
  onDone: () => void;
}

/** One category or group: its limit, the actions on it, or the inline form. */
export function LimitRow({
  hid,
  row,
  currency,
  editing,
  indent = false,
  nameId,
  onEdit,
  onDone,
}: LimitRowProps): ReactElement {
  const { t } = useTranslation('limits');
  const archived = row.state === 'archived';
  const isGroup = row.target.type === 'group';
  const actionsRef = useRef<HTMLDivElement>(null);
  const wasEditing = useRef(editing);

  // The form is gone: put focus back on the row's first action.
  useEffect(() => {
    // Only when focus has nowhere else to be: another row may have taken it.
    const active = document.activeElement;
    const orphaned = active === null || active === document.body;
    if (wasEditing.current && !editing && orphaned) {
      actionsRef.current?.querySelector('button')?.focus();
    }
    wasEditing.current = editing;
  }, [editing]);

  return (
    <li
      className={cn(
        'space-y-1 border-b py-3 last:border-b-0',
        isGroup &&
          '-mx-4 bg-muted/50 px-4 first:rounded-t-lg last:rounded-b-lg',
        indent && 'pl-6',
        archived && 'text-muted-foreground'
      )}
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span id={nameId} className={isGroup ? 'font-semibold' : 'font-medium'}>
          {row.target.name}
          {archived && (
            <Badge variant="secondary" className="ml-2">
              {t('row.archived')}
            </Badge>
          )}
        </span>
        {!editing && <LimitSummary row={row} currency={currency} />}
      </div>
      {!editing && row.ruleHint && <RuleHintText hint={row.ruleHint} />}
      {editing ? (
        <LimitForm
          hid={hid}
          target={row.target}
          current={row.limit}
          past={row.history.flatMap((e) =>
            e.kind === 'version' ? [e.limit] : []
          )}
          currency={currency}
          onDone={onDone}
        />
      ) : (
        <div ref={actionsRef}>
          <RowActions hid={hid} row={row} onEdit={onEdit} />
        </div>
      )}
      {!editing && (
        <LimitHistory
          name={row.target.name}
          entries={row.history}
          hasCurrentLimit={row.limit !== null}
        />
      )}
    </li>
  );
}

function RuleHintText({ hint }: { hint: RuleHint }): ReactElement {
  const { t, i18n } = useTranslation('limits');
  let text: string;
  if (hint.kind === 'categories') {
    text = t('rule.onCategories', { names: hint.names.join(', ') });
  } else if (hint.until === null) {
    text = t('rule.onGroup', { name: hint.name });
  } else {
    text = t('rule.onGroupUntil', {
      name: hint.name,
      date: formatLongDate(hint.until, i18n.language),
    });
  }
  return <p className="text-xs text-muted-foreground">{text}</p>;
}

function LimitSummary({
  row,
  currency,
}: {
  row: LimitRowModel;
  currency: string;
}): ReactElement {
  const { t, i18n } = useTranslation('limits');
  if (row.limit === null) {
    return (
      <span className="text-sm text-muted-foreground">
        {row.state === 'archived' ? t('row.expired') : t('row.noLimit')}
      </span>
    );
  }
  return (
    <span className="text-right text-sm">
      <span className="block">{limitText(row.limit, t, i18n.language)}</span>
      {row.otherCurrency && row.state !== 'archived' && (
        <span className="block text-xs text-muted-foreground">
          {t('row.otherCurrency', { currency })}
        </span>
      )}
    </span>
  );
}

function limitText(
  limit: SpendingLimit,
  t: TFunction<'limits'>,
  lang: string
): string {
  const per = t(`per.${limit.period_type}`);
  const amount = `${formatAmount(limit.amount, limit.currency, lang)} ${per}`;
  if (limit.effective_to === null) return amount;
  const until = t('row.until', {
    date: formatLongDate(limit.effective_to, lang),
  });
  return `${amount} · ${until}`;
}

function RowActions({
  hid,
  row,
  onEdit,
}: {
  hid: string;
  row: LimitRowModel;
  onEdit: () => void;
}): ReactElement | null {
  const { t } = useTranslation('limits');
  const [removing, setRemoving] = useState(false);

  if (row.state === 'archived') return null;
  if (row.state !== 'active' || row.limit === null) {
    return (
      <Button
        type="button"
        variant="outline"
        size="sm"
        aria-label={t('row.setLabel', { name: row.target.name })}
        onClick={onEdit}
      >
        {t('row.set')}
      </Button>
    );
  }
  return (
    <div className="flex gap-1">
      <Button
        type="button"
        variant="ghost"
        size="icon"
        aria-label={t('row.editLabel', { name: row.target.name })}
        onClick={onEdit}
      >
        <Pencil className="h-4 w-4" />
      </Button>
      <Button
        type="button"
        variant="ghost"
        size="icon"
        aria-label={t('row.removeLabel', { name: row.target.name })}
        onClick={() => {
          setRemoving(true);
        }}
      >
        <X className="h-4 w-4" />
      </Button>
      <RemoveLimitDialog
        hid={hid}
        target={row.target}
        limit={row.limit}
        open={removing}
        onOpenChange={setRemoving}
      />
    </div>
  );
}
