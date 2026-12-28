import type { ReactElement } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Card } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { useDraftBills } from '@/hooks/useDraftBills';
import { DEFAULT_LIMIT, DEFAULT_PAGE } from '@/types/pagination';
import { BillsListPage } from './BillsListPage';
import { BillCardGrid } from './components/BillCardGrid';
import { BillsTabs } from './components/BillsTabs';

export function BillsCards(): ReactElement {
  const { t } = useTranslation('bills');
  const drafts = useDraftBills(DEFAULT_PAGE, DEFAULT_LIMIT);
  const draftsTotal = drafts.data?.meta.total ?? 0;
  return (
    <BillsListPage
      listPath="/bills"
      title={t('cards.title')}
      header={<BillsTabs />}
      emptyNoBills={
        draftsTotal > 0 ? (
          <Card padding="xl" className="flex flex-col items-start gap-3">
            <Button asChild size="sm">
              <Link to="/bills/drafts">
                {t('drafts.toReview', { count: draftsTotal })}
              </Link>
            </Button>
          </Card>
        ) : undefined
      }
      renderBills={(bills, openBill, selection, slice) => (
        <BillCardGrid
          bills={bills}
          onCardClick={openBill}
          selection={selection}
          slice={slice}
        />
      )}
    />
  );
}
