import type { ReactElement } from 'react';
import { useMemo } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Card } from '@/components/ui/card';
import { PageContainer, PageHeader } from '@/components/ui/page';
import { Button } from '@/components/ui/button';
import { useDraftBills } from '@/hooks/useDraftBills';
import { DEFAULT_LIMIT } from '@/types/pagination';
import { parseBillsSearchParams } from '@/api/parseBillsSearchParams';
import { BillCardGrid } from './components/BillCardGrid';
import { BillsTabs } from './components/BillsTabs';
import { FailedBillsGroup } from './components/FailedBillsGroup';
import { Pagination } from './components/Pagination';
import { useDetailOutlet } from './useDetailOutlet';
import { MoveResultProvider } from './move/MoveResultProvider';

// Drafts (bills waiting for review). The endpoint takes only page and limit,
// so this tab has no filters. A draft moved from its detail is reported here.
export function DraftBills(): ReactElement {
  return (
    <MoveResultProvider showDuplicatesHref="/bills/confirmed?include_duplicates=true">
      <DraftBillsBody />
    </MoveResultProvider>
  );
}

function DraftBillsBody(): ReactElement {
  const { t } = useTranslation('bills');
  const [sp, setSp] = useSearchParams();
  const page = useMemo(() => parseBillsSearchParams(sp).page, [sp]);
  const q = useDraftBills(page, DEFAULT_LIMIT);

  const setPage = (next: number): void => {
    setSp(next > 1 ? { page: String(next) } : {});
  };

  const { outlet, pageMode, openBill } = useDetailOutlet();

  // On desktop an open bill is a page of its own, so the list steps aside.
  if (pageMode && outlet) return outlet;

  return (
    <>
      <PageContainer>
        <PageHeader title={t('cards.title')} />
        <BillsTabs />

        <FailedBillsGroup />

        {q.isLoading && (
          <p className="text-sm text-muted-foreground">
            {t('confirmed.detail.loading')}
          </p>
        )}

        {q.isError && (
          <div className="flex items-center gap-2">
            <p className="text-sm text-destructive">
              {t('confirmed.table.loadError')}
            </p>
            <Button
              variant="outline"
              size="sm"
              onClick={() => void q.refetch()}
            >
              {t('confirmed.filters.retry')}
            </Button>
          </div>
        )}

        {q.data?.data.length === 0 && (
          <Card padding="xl">
            <p className="text-sm">{t('drafts.empty')}</p>
          </Card>
        )}

        {q.data && q.data.data.length > 0 && (
          <>
            <BillCardGrid bills={q.data.data} onCardClick={openBill} />
            <Pagination meta={q.data.meta} onPageChange={setPage} />
          </>
        )}
      </PageContainer>
      {outlet}
    </>
  );
}
