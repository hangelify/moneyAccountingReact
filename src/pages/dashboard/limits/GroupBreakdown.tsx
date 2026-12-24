import type { ReactElement } from 'react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';
import { Badge } from '@/components/ui/badge';
import { formatAmount } from '@/lib/format';
import { cn } from '@/lib/utils';
import type { LimitReportGroupCategory } from '@/types/limitReport';
import { isManualLine } from './manualLines';

interface GroupBreakdownProps {
  /** For the expand button's `aria-controls`. */
  id: string;
  lines: LimitReportGroupCategory[];
  /** Category ids of the group; null when the group list is not loaded. */
  members: ReadonlySet<string> | null;
  currency: string;
  /** The report period is over: the group makeup is today's, not then. */
  past: boolean;
  /** Where a line leads: the group's bills of that category. */
  linkTo: (line: LimitReportGroupCategory) => string;
}

/** What a group's spending is made of, by the category of its lines. */
export function GroupBreakdown({
  id,
  lines,
  members,
  currency,
  past,
  linkTo,
}: GroupBreakdownProps): ReactElement {
  const { t, i18n } = useTranslation('limits');
  const manual = lines.map((line) => isManualLine(line, members));

  const items = lines.map((line, i) => {
    const name = line.category_name ?? t('breakdown.none');
    return (
      <li key={line.category_id ?? ''} className="space-y-0.5">
        <div
          className={cn(
            'flex items-baseline justify-between gap-3',
            line.category_archived && 'text-muted-foreground'
          )}
        >
          <span className="flex min-w-0 items-baseline gap-2">
            <Link
              to={linkTo(line)}
              className="truncate underline decoration-muted-foreground/50 underline-offset-4 hover:decoration-current"
            >
              {manual[i] ? t('breakdown.manual', { name }) : name}
            </Link>
            {line.category_archived && (
              <Badge variant="secondary" size="sm" className="shrink-0">
                {t('row.archived')}
              </Badge>
            )}
          </span>
          <span className="shrink-0">
            {formatAmount(line.spent, currency, i18n.language)}
          </span>
        </div>
        {line.unconverted_lines > 0 && (
          <p className="text-muted-foreground">
            {t('report.unconvertedLines', { count: line.unconverted_lines })}
          </p>
        )}
      </li>
    );
  });

  return (
    <div id={id} className="space-y-2 pl-4 text-sm">
      <ul className="space-y-1">{items}</ul>
      {manual.includes(true) && (
        <p className="text-muted-foreground">{t('breakdown.manualNote')}</p>
      )}
      {past && (
        <p className="text-muted-foreground">{t('breakdown.pastNote')}</p>
      )}
    </div>
  );
}
