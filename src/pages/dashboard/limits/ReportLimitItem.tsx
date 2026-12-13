import type { ReactElement } from 'react';
import { useId, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ChevronDown, ChevronRight } from 'lucide-react';
import { Button } from '@/components/ui/button';
import type { LimitReport } from '@/types/limitReport';
import { billsLinkForCategory, billsLinkForGroup } from './billsLink';
import { GroupBreakdown } from './GroupBreakdown';
import { LimitReportRow } from './LimitReportRow';
import type { ReportLimitRow } from './reportRows';

interface ReportLimitItemProps {
  row: ReportLimitRow;
  report: LimitReport;
  /** Category ids of the row's group; null when unknown. */
  members: ReadonlySet<string> | null;
  /** The report period is over. */
  past: boolean;
  carryLine: (row: ReportLimitRow) => ReactElement | null;
  carriedFromLabel: string | undefined;
}

/** A category's or a group's row; a group's opens to its categories. */
export function ReportLimitItem({
  row,
  report,
  members,
  past,
  carryLine,
  carriedFromLabel,
}: ReportLimitItemProps): ReactElement {
  const { t } = useTranslation('limits');
  const [open, setOpen] = useState(false);
  const breakdownId = useId();
  const lines = row.breakdown ?? [];
  const name = row.target.name;
  const Chevron = open ? ChevronDown : ChevronRight;

  return (
    <LimitReportRow
      name={name}
      figures={row}
      currency={report.currency}
      archived={row.archived}
      {...(row.limit === null && {
        noRate: { amount: row.limit_amount, currency: row.limit_currency },
      })}
      unconvertedLines={row.unconverted_lines}
      carryIncomplete={row.carry_incomplete}
      carriedFromLabel={carriedFromLabel}
      footer={carryLine(row)}
      href={
        row.target.type === 'category'
          ? billsLinkForCategory(row.target.id, report)
          : billsLinkForGroup(row.target.id, report)
      }
      nameAddon={
        lines.length > 0 && (
          <Button
            type="button"
            variant="ghost"
            size="icon"
            className="h-6 w-6 shrink-0 self-center"
            aria-expanded={open}
            aria-controls={breakdownId}
            aria-label={t(open ? 'breakdown.hide' : 'breakdown.show', {
              name,
            })}
            onClick={() => {
              setOpen((v) => !v);
            }}
          >
            <Chevron className="h-4 w-4" aria-hidden />
          </Button>
        )
      }
      details={
        open && (
          <GroupBreakdown
            id={breakdownId}
            lines={lines}
            members={members}
            currency={report.currency}
            past={past}
            linkTo={(line) =>
              billsLinkForGroup(
                row.target.id,
                report,
                line.category_id ?? 'none'
              )
            }
          />
        )
      }
    />
  );
}
