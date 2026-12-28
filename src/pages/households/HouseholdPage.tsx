import type { ReactElement, ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { Link, useParams } from 'react-router-dom';
import { LoadingFallback } from '@/components/common/LoadingFallback';
import { PageContainer, PageHeader } from '@/components/ui/page';
import { Button } from '@/components/ui/button';
import { useHouseholds } from '@/contexts/HouseholdContext';
import type { Household } from '@/types/households';

interface HouseholdPageProps {
  /** Shown with a retry when the budgets list fails to load. */
  loadFailed: string;
  children: (household: Household) => ReactNode;
}

/** A page of one budget, the one in the `:id` route param. */
export function HouseholdPage({
  loadFailed,
  children,
}: HouseholdPageProps): ReactElement {
  const { t } = useTranslation('households');
  const { id = '' } = useParams();
  const { status, households, refetch } = useHouseholds();

  if (status === 'idle' || status === 'loading') return <LoadingFallback />;
  if (status === 'error') {
    return (
      <HouseholdPageShell>
        <LoadFailed
          message={loadFailed}
          onRetry={() => {
            void refetch();
          }}
        />
      </HouseholdPageShell>
    );
  }
  const household = households.find((h) => h.id === id);
  if (!household) {
    return (
      <HouseholdPageShell>
        <div>
          <p className="text-muted-foreground">{t('page.notFound')}</p>
          <Link to="/households" className="text-sm underline">
            {t('page.backToList')}
          </Link>
        </div>
      </HouseholdPageShell>
    );
  }
  return <>{children(household)}</>;
}

export function HouseholdPageShell({
  children,
}: {
  children: ReactNode;
}): ReactElement {
  return <PageContainer width="2xl">{children}</PageContainer>;
}

/** The link back to the budgets, the title and an optional subtitle. */
export function HouseholdPageHeader({
  title,
  children,
}: {
  title: string;
  children?: ReactNode;
}): ReactElement {
  const { t } = useTranslation('households');
  return (
    <PageHeader
      title={title}
      back={
        <Link
          to="/households"
          className="text-sm text-muted-foreground underline"
        >
          ← {t('page.back')}
        </Link>
      }
    >
      {children}
    </PageHeader>
  );
}

export function LoadFailed({
  message,
  onRetry,
}: {
  message: string;
  onRetry: () => void;
}): ReactElement {
  const { t } = useTranslation('households');
  return (
    <div role="alert" className="flex flex-wrap items-center gap-3">
      <p className="text-muted-foreground">{message}</p>
      <Button size="sm" onClick={onRetry}>
        {t('page.retry')}
      </Button>
    </div>
  );
}
