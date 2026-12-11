import type { ReactElement } from 'react';
import { useTranslation } from 'react-i18next';
import { LoadingFallback } from '@/components/common/LoadingFallback';
import { useCategoryGroupsQuery } from '@/hooks/useCategoryGroups';
import type { CategoryGroupList } from '@/types/categoryGroups';
import type { Household } from '@/types/households';
import {
  HouseholdPage,
  HouseholdPageHeader,
  HouseholdPageShell,
  LoadFailed,
} from '../HouseholdPage';
import { CategoryGroupCard } from './CategoryGroupCard';

/** `/households/:id/category-groups`: how a budget's categories are grouped. */
export function CategoryGroupsPage(): ReactElement {
  const { t } = useTranslation('categoryGroups');
  return (
    <HouseholdPage loadFailed={t('loadFailed')}>
      {(household) => <GroupsOf household={household} />}
    </HouseholdPage>
  );
}

function GroupsOf({ household }: { household: Household }): ReactElement {
  const { t } = useTranslation('categoryGroups');
  const query = useCategoryGroupsQuery(household.id);

  if (query.isPending) return <LoadingFallback />;
  return (
    <HouseholdPageShell>
      <HouseholdPageHeader title={t('title', { name: household.name })} />
      {query.isError ? (
        <LoadFailed
          message={t('loadFailed')}
          onRetry={() => {
            void query.refetch();
          }}
        />
      ) : (
        <GroupCards list={query.data} />
      )}
    </HouseholdPageShell>
  );
}

function GroupCards({ list }: { list: CategoryGroupList }): ReactElement {
  const { t } = useTranslation('categoryGroups');
  const { groups, ungrouped } = list;

  if (groups.length === 0 && ungrouped.length === 0) {
    return <p className="text-muted-foreground">{t('noCategories')}</p>;
  }
  return (
    <>
      {groups.length === 0 && (
        <p className="text-muted-foreground">{t('noGroups')}</p>
      )}
      {groups.map((group) => (
        <CategoryGroupCard
          key={group.id}
          title={group.name}
          categories={group.categories}
        />
      ))}
      {ungrouped.length > 0 && (
        <CategoryGroupCard title={t('ungrouped')} categories={ungrouped} />
      )}
    </>
  );
}
