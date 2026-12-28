import type { ReactElement } from 'react';
import { useTranslation } from 'react-i18next';
import { Outlet } from 'react-router-dom';
import { PageContainer, PageHeader } from '@/components/ui/page';
import { SegmentedNav } from '@/components/ui/segmented-tabs';

export function Dashboard(): ReactElement {
  const { t } = useTranslation('header');
  const { t: td } = useTranslation('dashboard');
  return (
    <PageContainer gap={6}>
      <PageHeader title={t('nav.dashboard')} />
      <SegmentedNav
        aria-label={td('tabs.label')}
        items={[
          { to: '/dashboard/limits', label: td('tabs.limits') },
          { to: '/dashboard/spending', label: td('tabs.spending') },
        ]}
      />
      <Outlet />
    </PageContainer>
  );
}
