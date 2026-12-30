import type { ReactElement } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { ApiError } from '@/auth/apiError';
import { LoadingFallback } from '@/components/common/LoadingFallback';
import { Alert } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { PageContainer, PageHeader } from '@/components/ui/page';
import { useHouseholds } from '@/contexts/HouseholdContext';
import { useBankImport } from '@/hooks/useBankImport';
import { useLinkHousehold } from '@/hooks/useLinkHousehold';
import { BankImportSummary } from './BankImportSummary';

/** `/bank-imports/:id`: what is known about one uploaded statement. */
export function BankImportPage(): ReactElement {
  const { t } = useTranslation('bankImports');
  return (
    <PageContainer width="2xl">
      <PageHeader title={t('page.title')} />
      <BankImportBody />
    </PageContainer>
  );
}

function BankImportBody(): ReactElement {
  const { t } = useTranslation('bankImports');
  const { id } = useParams<{ id: string }>();
  const { status, refetch } = useHouseholds();
  // A link's budget is applied first.
  const linkState = useLinkHousehold();
  const query = useBankImport(linkState === 'ready' ? id : undefined);

  if (status === 'error') return <LoadFailed onRetry={() => void refetch()} />;
  if (status === 'empty' || linkState === 'inaccessible') {
    return <Unavailable message={t('page.inaccessible')} />;
  }
  // A failed refresh keeps the summary already loaded on screen.
  if (query.data) return <BankImportSummary bankImport={query.data} />;
  if (query.isPending) return <LoadingFallback />;
  if (query.error instanceof ApiError && query.error.status === 404) {
    return <Unavailable message={t('page.notFound')} />;
  }
  return <LoadFailed onRetry={() => void query.refetch()} />;
}

function Unavailable({ message }: { message: string }): ReactElement {
  const { t } = useTranslation('bankImports');
  return (
    <div className="space-y-2">
      <p role="alert">{message}</p>
      <Link to="/bills" className="text-sm underline underline-offset-4">
        {t('page.toBills')}
      </Link>
    </div>
  );
}

function LoadFailed({ onRetry }: { onRetry: () => void }): ReactElement {
  const { t } = useTranslation(['bankImports', 'common']);
  return (
    <Alert
      variant="destructive"
      role="alert"
      actions={
        <Button type="button" variant="outline" size="sm" onClick={onRetry}>
          {t('common:actions.retry')}
        </Button>
      }
    >
      {t('bankImports:page.loadFailed')}
    </Alert>
  );
}
