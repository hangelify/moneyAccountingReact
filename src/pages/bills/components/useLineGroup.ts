import { useActiveHouseholdId } from '@/contexts/HouseholdContext';
import { useCategoryGroupsQuery } from '@/hooks/useCategoryGroups';
import { categoryPatch, groupOfCategory } from '@/lib/lineGroup';
import type { CategoryValue } from '@/components/categories/CategoryPicker';
import type { BillEditItem } from '@/types/bills';
import type { CategoryGroup } from '@/types/categoryGroups';

interface LineGroupEditing {
  groups: CategoryGroup[] | undefined;
  /** For the category picker: the group follows unless it's manual. */
  onCategory: (next: CategoryValue) => void;
  onMove: (group: CategoryGroup) => void;
  onReset: () => void;
}

/** The group handlers of an editable bill line. */
export function useLineGroup(
  item: BillEditItem,
  onChange: (patch: Partial<BillEditItem>) => void
): LineGroupEditing {
  const hid = useActiveHouseholdId();
  const { data: list } = useCategoryGroupsQuery(hid ?? '', hid !== null);
  return {
    groups: list?.groups,
    onCategory: (next) => onChange(categoryPatch(item, next, list)),
    onMove: ({ id, name }) => onChange({ group: { id, name, manual: true } }),
    onReset: () =>
      onChange({
        group:
          list && item.category
            ? groupOfCategory(list, item.category.id)
            : null,
      }),
  };
}
