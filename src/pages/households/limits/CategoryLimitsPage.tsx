import { useState, type ReactElement } from 'react';
import { useTranslation } from 'react-i18next';
import { LoadingFallback } from '@/components/common/LoadingFallback';
import { useCategoryGroupsQuery } from '@/hooks/useCategoryGroups';
import {
  useLimitHistoryQuery,
  useLimitsQuery,
} from '@/hooks/useCategoryLimits';
import { targetKey } from '@/lib/limitTarget';
import type { Household } from '@/types/households';
import {
  HouseholdPage,
  HouseholdPageHeader,
  HouseholdPageShell,
  LoadFailed,
} from '../HouseholdPage';
import { LimitRow } from './LimitRow';
import {
  buildLimitSections,
  type LimitRowModel,
  type LimitSection,
} from './limitRows';
import { Card } from '@/components/ui/card';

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
  const groups = useCategoryGroupsQuery(household.id);
  const limits = useLimitsQuery(household.id);
  const history = useLimitHistoryQuery(household.id);

  const header = (
    <HouseholdPageHeader title={t('page.title', { name: household.name })}>
      <p className="text-sm text-muted-foreground">
        {t('page.currency', { currency: household.currency })}
      </p>
    </HouseholdPageHeader>
  );

  // A failed background refetch keeps the rows (and an open editor) on screen.
  const failedFirstLoad =
    (groups.isError && groups.data === undefined) ||
    (limits.isError && limits.data === undefined);
  if (failedFirstLoad) {
    return (
      <HouseholdPageShell>
        {header}
        <LoadFailed
          message={t('page.loadFailed')}
          onRetry={() => {
            void groups.refetch();
            void limits.refetch();
            void history.refetch();
          }}
        />
      </HouseholdPageShell>
    );
  }
  if (groups.isPending || limits.isPending) return <LoadingFallback />;

  const sections = buildLimitSections(
    groups.data,
    limits.data,
    household.currency,
    history.data
  );
  return (
    <HouseholdPageShell>
      {header}
      {sections.length === 0 ? (
        <p className="text-muted-foreground">{t('page.empty')}</p>
      ) : (
        <Sections
          hid={household.id}
          currency={household.currency}
          sections={sections}
        />
      )}
    </HouseholdPageShell>
  );
}

/** Id of a group row's name, which names the group's section. */
function groupNameId(key: string): string {
  return `group-name-${key}`;
}

function Sections({
  hid,
  currency,
  sections,
}: {
  hid: string;
  currency: string;
  sections: LimitSection[];
}): ReactElement {
  const { t } = useTranslation('limits');
  // One form open on the whole page: a `targetKey`.
  const [editingId, setEditingId] = useState<string | null>(null);

  const renderRow = (row: LimitRowModel, indent = false): ReactElement => {
    const key = targetKey(row.target);
    return (
      <LimitRow
        key={key}
        hid={hid}
        row={row}
        currency={currency}
        editing={editingId === key}
        indent={indent}
        nameId={row.target.type === 'group' ? groupNameId(key) : undefined}
        onEdit={() => {
          setEditingId(key);
        }}
        onDone={() => {
          // A late save of this row must not close another one.
          setEditingId((cur) => (cur === key ? null : cur));
        }}
      />
    );
  };

  return (
    <div className="space-y-4">
      {sections.map((section) => (
        <section
          key={
            section.kind === 'group'
              ? targetKey(section.group.target)
              : section.kind
          }
          aria-labelledby={
            section.kind === 'group'
              ? groupNameId(targetKey(section.group.target))
              : undefined
          }
        >
          {section.kind !== 'group' && (
            <h2 className="mb-2 text-sm font-medium text-muted-foreground">
              {t(`section.${section.kind}`)}
            </h2>
          )}
          <Card asChild padding="none" className="px-4">
            <ul>
              {section.kind === 'group' && renderRow(section.group)}
              {section.rows.map((row) =>
                renderRow(row, section.kind === 'group')
              )}
            </ul>
          </Card>
        </section>
      ))}
    </div>
  );
}
