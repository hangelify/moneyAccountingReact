import { useRef, useState, type ReactElement } from 'react';
import { useTranslation } from 'react-i18next';
import { Plus } from 'lucide-react';
import { LoadingFallback } from '@/components/common/LoadingFallback';
import { isHouseholdForbidden } from '@/auth/isHouseholdForbidden';
import { Button } from '@/components/ui/button';
import { toast } from '@/components/ui/use-toast';
import {
  useCategoryGroupsQuery,
  useReorderCategoryGroups,
} from '@/hooks/useCategoryGroups';
import { moveGroup } from '@/lib/categoryGroupOrder';
import type { CategoryGroupList } from '@/types/categoryGroups';
import type { Household } from '@/types/households';
import {
  HouseholdPage,
  HouseholdPageHeader,
  HouseholdPageShell,
  LoadFailed,
} from '../HouseholdPage';
import { CategoryGroupCard } from './CategoryGroupCard';
import { GroupMenu } from './GroupMenu';
import { GroupNameDialog } from './GroupNameDialog';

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
      {query.data === undefined ? (
        <LoadFailed
          message={t('loadFailed')}
          onRetry={() => {
            void query.refetch();
          }}
        />
      ) : (
        // A failed refetch keeps the groups already loaded on screen.
        <Groups hid={household.id} list={query.data} />
      )}
    </HouseholdPageShell>
  );
}

function Groups({
  hid,
  list,
}: {
  hid: string;
  list: CategoryGroupList;
}): ReactElement {
  const { t } = useTranslation('categoryGroups');
  const [creating, setCreating] = useState(false);
  const newButton = useRef<HTMLButtonElement>(null);
  const focusNew = (): void => newButton.current?.focus();
  return (
    <>
      <Button
        ref={newButton}
        type="button"
        variant="outline"
        size="sm"
        onClick={() => {
          setCreating(true);
        }}
      >
        <Plus className="mr-2 h-4 w-4" aria-hidden="true" />
        {t('new')}
      </Button>
      <GroupNameDialog
        hid={hid}
        group={null}
        open={creating}
        onOpenChange={setCreating}
        onCloseAutoFocus={(event) => {
          event.preventDefault();
          focusNew();
        }}
      />
      <GroupCards hid={hid} list={list} onDeleted={focusNew} />
    </>
  );
}

function GroupCards({
  hid,
  list,
  onDeleted,
}: {
  hid: string;
  list: CategoryGroupList;
  onDeleted: () => void;
}): ReactElement {
  const { t } = useTranslation('categoryGroups');
  const { groups, ungrouped } = list;
  const reorder = useReorderCategoryGroups(hid);

  /** Undefined past the ends of the list and while an order is being saved. */
  const mover = (index: number, by: -1 | 1): (() => void) | undefined => {
    if (reorder.isPending || groups[index + by] === undefined) return undefined;
    return () => {
      reorder.mutate(moveGroup(groups, index, by), {
        onError: (error) => {
          if (isHouseholdForbidden(error)) return;
          toast({ variant: 'destructive', title: t('errors.orderFailed') });
        },
      });
    };
  };

  if (groups.length === 0 && ungrouped.length === 0) {
    return <p className="text-muted-foreground">{t('noCategories')}</p>;
  }
  return (
    <>
      {groups.length === 0 && (
        <p className="text-muted-foreground">{t('noGroups')}</p>
      )}
      {groups.map((group, index) => (
        <CategoryGroupCard
          key={group.id}
          title={group.name}
          categories={group.categories}
          actions={
            <GroupMenu
              hid={hid}
              group={group}
              onMoveUp={mover(index, -1)}
              onMoveDown={mover(index, 1)}
              onDeleted={onDeleted}
            />
          }
        />
      ))}
      {ungrouped.length > 0 && (
        <CategoryGroupCard title={t('ungrouped')} categories={ungrouped} />
      )}
    </>
  );
}
