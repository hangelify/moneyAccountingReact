import { useState, type ReactElement } from 'react';
import { useTranslation } from 'react-i18next';
import { LoadingFallback } from '@/components/common/LoadingFallback';
import {
  useCategoryLimitHistoryQuery,
  useCategoryLimitsQuery,
} from '@/hooks/useCategoryLimits';
import { useHouseholdCategories } from '@/hooks/useCategoryTree';
import type { Household } from '@/types/households';
import {
  HouseholdPage,
  HouseholdPageHeader,
  HouseholdPageShell,
  LoadFailed,
} from '../HouseholdPage';
import { LimitRow } from './LimitRow';
import { buildLimitRows } from './limitRows';

/** `/households/:id/limits`: the spending limits of one budget. */
export function CategoryLimitsPage(): ReactElement {
  const { t } = useTranslation('limits');
  return (
    <HouseholdPage loadFailed={t('page.loadFailed')}>
      {(household) => <LimitsOf household={household} />}
    </HouseholdPage>
  );
}

function LimitsOf({ household }: { household: Household }): ReactElement {
  const { t } = useTranslation('limits');
  const categories = useHouseholdCategories(household.id);
  const limits = useCategoryLimitsQuery(household.id);
  const history = useCategoryLimitHistoryQuery(household.id);
  const [editingId, setEditingId] = useState<string | null>(null);

  const header = (
    <HouseholdPageHeader title={t('page.title', { name: household.name })}>
      <p className="text-sm text-muted-foreground">
        {t('page.currency', { currency: household.currency })}
      </p>
    </HouseholdPageHeader>
  );

  if (categories.isError || limits.isError) {
    return (
      <HouseholdPageShell>
        {header}
        <LoadFailed
          message={t('page.loadFailed')}
          onRetry={() => {
            void categories.refetch();
            void limits.refetch();
          }}
        />
      </HouseholdPageShell>
    );
  }
  if (categories.isPending || limits.isPending) return <LoadingFallback />;

  const rows = buildLimitRows(
    categories.data,
    limits.data,
    household.currency,
    history.data
  );
  return (
    <HouseholdPageShell>
      {header}
      {rows.length === 0 ? (
        <p className="text-muted-foreground">{t('page.empty')}</p>
      ) : (
        <ul className="rounded-lg border bg-card px-4">
          {rows.map((row) => (
            <LimitRow
              key={row.categoryId}
              hid={household.id}
              row={row}
              currency={household.currency}
              editing={editingId === row.categoryId}
              onEdit={() => {
                setEditingId(row.categoryId);
              }}
              onDone={() => {
                // A late save of this row must not close another one.
                setEditingId((cur) => (cur === row.categoryId ? null : cur));
              }}
            />
          ))}
        </ul>
      )}
    </HouseholdPageShell>
  );
}
