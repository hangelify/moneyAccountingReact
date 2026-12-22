import { Loader2 } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { DropdownMenuItem } from '@/components/ui/dropdown-menu';
import { billPath } from '@/lib/billPath';
import { cn } from '@/lib/utils';
import { batchItemChip, type BatchChip } from './batchItemChip';
import type { BillBatchItem } from '@/types/bills';
import type { ReactElement } from 'react';

interface BatchItemRowProps {
  item: BillBatchItem;
  /** Budget of the batch, so the link opens the draft in it. */
  hid: string;
  thumbnail?: string | undefined;
  waiting: boolean;
  /** Opened through Review in this session. */
  viewed: boolean;
  onReview: () => void;
}

const CHIP_CLASS: Partial<Record<BatchChip, string>> = {
  confirmed: 'bg-success text-success-foreground',
  possibleDuplicate: 'bg-warning text-warning-foreground',
};

function RowLink({
  item,
  hid,
  chip,
  onReview,
}: {
  item: BillBatchItem;
  hid: string;
  chip: BatchChip;
  onReview: () => void;
}): ReactElement | null {
  const { t } = useTranslation('header');
  // What became of the bill decides first: a deleted bill has nowhere to go.
  if (chip === 'discarded') return null;
  if ((chip === 'confirmed' || chip === 'duplicate') && item.bill_id) {
    return (
      <DropdownMenuItem asChild className="shrink-0 py-0.5">
        <Link to={billPath('confirmed', item.bill_id, hid)}>
          {t('batches.openBill')}
        </Link>
      </DropdownMenuItem>
    );
  }
  if (item.status === 'failed') {
    return (
      <DropdownMenuItem asChild className="shrink-0 py-0.5">
        <Link to="/bills/drafts#failed">{t('batches.openFailed')}</Link>
      </DropdownMenuItem>
    );
  }
  if (item.status !== 'done' || !item.bill_id) return null;
  return (
    <DropdownMenuItem asChild className="shrink-0 py-0.5">
      <Link to={billPath('drafts', item.bill_id, hid)} onClick={onReview}>
        {t('batches.review')}
      </Link>
    </DropdownMenuItem>
  );
}

export function BatchItemRow({
  item,
  hid,
  thumbnail,
  waiting,
  viewed,
  onReview,
}: BatchItemRowProps): ReactElement {
  const { t } = useTranslation('header');
  const n = item.position + 1;
  const chip = batchItemChip(item, { waiting, viewed });

  return (
    <div className="flex items-center gap-2 px-2 py-1.5 text-sm">
      {thumbnail ? (
        <img
          src={thumbnail}
          alt=""
          className="h-8 w-8 shrink-0 rounded object-cover"
        />
      ) : (
        <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded bg-muted text-xs text-muted-foreground">
          {n}
        </span>
      )}
      <span className="shrink-0">{t('batches.photo', { n })}</span>
      <span
        className={cn(
          'inline-flex shrink-0 items-center gap-1 rounded-full px-2 py-0.5 text-xs',
          CHIP_CLASS[chip] ?? 'bg-muted'
        )}
      >
        {chip === 'processing' && <Loader2 className="h-3 w-3 animate-spin" />}
        {t(`batches.chips.${chip}`)}
      </span>
      <span className="ml-auto flex min-w-0 items-center gap-2">
        {item.status === 'failed' && item.parse_error_message && (
          <span
            className="min-w-0 truncate text-xs text-muted-foreground"
            title={item.parse_error_message}
          >
            {item.parse_error_message}
          </span>
        )}
        <RowLink item={item} hid={hid} chip={chip} onReview={onReview} />
      </span>
    </div>
  );
}
