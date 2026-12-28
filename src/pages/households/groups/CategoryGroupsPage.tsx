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
import type { CategoryGroupList, CategoryRef } from '@/types/categoryGroups';
import type { Household } from '@/types/households';
import {
  HouseholdPage,
  HouseholdPageHeader,
  HouseholdPageShell,
  LoadFailed,
} from '../HouseholdPage';
import { CategoryGroupCard } from './CategoryGroupCard';
import { CategoryMenu } from './CategoryMenu';
import { GroupMenu } from './GroupMenu';
import { MoveConflictDialog } from './MoveConflictDialog';
import { GroupNameDialog } from './GroupNameDialog';
import { useCategoryDrag } from './useCategoryDrag';
import { useCategoryMover, type GroupRef } from './useCategoryMover';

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
  const focusNew = (options?: FocusOptions): void =>
    newButton.current?.focus(options);
  return (
    <>
      <Button
        ref={newButton}
        type="button"
        variant="outline"
        size="sm"
        className="self-start"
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
      <GroupCards hid={hid} list={list} focusNew={focusNew} />
    </>
  );
}

function GroupCards({
  hid,
  list,
  focusNew,
}: {
  hid: string;
  list: CategoryGroupList;
  focusNew: (options?: FocusOptions) => void;
}): ReactElement {
  const { t } = useTranslation('categoryGroups');
  const { groups, ungrouped } = list;
  const reorder = useReorderCategoryGroups(hid);
  const mover = useCategoryMover(hid, list, focusNew);
  const busy = reorder.isPending || mover.saving;
  const dragOf = useCategoryDrag(mover.move, busy);

  /** Undefined past the ends of the list and while something is being saved. */
  const orderMover = (index: number, by: -1 | 1): (() => void) | undefined => {
    if (busy || groups[index + by] === undefined) return undefined;
    return () => {
      reorder.mutate(moveGroup(groups, index, by), {
        onError: (error) => {
          if (isHouseholdForbidden(error)) return;
          toast({ variant: 'destructive', title: t('errors.orderFailed') });
        },
      });
    };
  };

  const categoryMenu =
    (from: GroupRef) =>
    (category: CategoryRef): ReactElement => (
      <CategoryMenu
        category={category}
        from={from}
        groups={groups}
        disabled={busy}
        onMove={(to) => {
          mover.move(category, from, to);
        }}
        buttonRef={mover.menuButton(category.id)}
      />
    );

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
          renderActions={categoryMenu(group)}
          drag={dragOf(group)}
          actions={
            <GroupMenu
              hid={hid}
              group={group}
              onMoveUp={orderMover(index, -1)}
              onMoveDown={orderMover(index, 1)}
              onDeleted={focusNew}
            />
          }
        />
      ))}
      {ungrouped.length > 0 && (
        <CategoryGroupCard
          title={t('ungrouped')}
          categories={ungrouped}
          renderActions={categoryMenu(null)}
          drag={dragOf(null)}
        />
      )}
      {mover.conflict && (
        <MoveConflictDialog conflict={mover.conflict} mover={mover} />
      )}
    </>
  );
}
