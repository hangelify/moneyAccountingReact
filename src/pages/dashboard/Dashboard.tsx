import type { ReactElement } from 'react';
import { useTranslation } from 'react-i18next';
import { Outlet } from 'react-router-dom';
import { SegmentedNav } from '@/components/ui/segmented-tabs';

export function Dashboard(): ReactElement {
  const { t } = useTranslation('header');
  const { t: td } = useTranslation('dashboard');
  return (
    <div className="container mx-auto px-4 py-6 sm:py-8">
      <div className="space-y-6">
        <div>
          <h1 className="text-2xl font-bold sm:text-3xl">
            {t('nav.dashboard')}
          </h1>
        </div>
        <SegmentedNav
          aria-label={td('tabs.label')}
          items={[
            { to: '/dashboard/limits', label: td('tabs.limits') },
            { to: '/dashboard/spending', label: td('tabs.spending') },
          ]}
        />
        <Outlet />
      </div>
    </div>
  );
}
