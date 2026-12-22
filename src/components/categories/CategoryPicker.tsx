import type { ReactElement } from 'react';
import { useTranslation } from 'react-i18next';
import { ChevronsUpDown } from 'lucide-react';
import { useActiveHouseholdId } from '@/contexts/HouseholdContext';
import { useCategoryTree } from '@/hooks/useCategoryTree';
import { useCategoryGroupsQuery } from '@/hooks/useCategoryGroups';
import { buildGroupedTree } from '@/hooks/categoryTree';
import { formatTarget } from '@/lib/lineCategory';
import { cn } from '@/lib/utils';
import { focusSearchAtEnd } from '@/lib/comboboxKeys';
import { useCombobox } from '@/hooks/useCombobox';
import { OverflowTooltip } from '@/components/common/OverflowTooltip';
import { Command, CommandInput, CommandList } from '@/components/ui/command';
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from '@/components/ui/popover';
import type { RecentCategory } from '@/types/categories';
import { CategoryOptions } from './CategoryOptions';
import { rowKey, type CategoryValue } from './categoryValue';

export type { CategoryValue } from './categoryValue';

interface CategoryPickerProps {
  value: CategoryValue;
  onChange: (next: CategoryValue) => void;
  disabled?: boolean;
  id?: string;
  'aria-label'?: string | undefined;
  // Marks the trigger invalid and points it at its error text.
  'aria-invalid'?: boolean | undefined;
  'aria-describedby'?: string | undefined;
  // Show the full value in a tooltip when the trigger cuts it off.
  overflowTooltip?: boolean;
  // The trigger's text when there's no value; defaults to a placeholder.
  emptyLabel?: string;
  // Listed first while the search is empty; bill lines don't pass it.
  recent?: RecentCategory[] | undefined;
  // List the budget's groups (pickable) above their categories.
  withGroups?: boolean;
  // Below 768px show a long name in full, on more lines, instead of cutting it.
  wrapOnPhone?: boolean;
}

/**
 * Picks a line's category: a whole category, or one of its sub-categories.
 * The trigger shows the line's own value, so one no longer in the list (a
 * deleted category) still reads right.
 */
export function CategoryPicker({
  value,
  onChange,
  disabled,
  id,
  'aria-label': ariaLabel,
  'aria-invalid': ariaInvalid,
  'aria-describedby': ariaDescribedBy,
  overflowTooltip,
  emptyLabel,
  recent,
  withGroups = false,
  wrapOnPhone = false,
}: CategoryPickerProps): ReactElement {
  const { t } = useTranslation('bills');
  const { status, tree, refetch } = useCategoryTree();
  const {
    open,
    query,
    setQuery,
    onOpenChange,
    openFromKey,
    close,
    setTrigger,
  } = useCombobox();

  const hid = useActiveHouseholdId();
  const groups = useCategoryGroupsQuery(hid ?? '', withGroups && hid !== null);
  const sections =
    withGroups && groups.data ? buildGroupedTree(tree, groups.data) : null;

  const current = rowKey(value);
  const label = formatTarget(value, t('review.items.groupBadge'));

  const pick = (next: CategoryValue): void => {
    close();
    onChange(next);
  };

  // The tooltip wraps only the trigger: the list renders in place, and
  // typing in its search must not reach the tooltip.
  const trigger = (
    <PopoverTrigger asChild>
      <button
        ref={setTrigger}
        type="button"
        id={id}
        role="combobox"
        aria-label={ariaLabel}
        aria-invalid={ariaInvalid}
        aria-describedby={ariaDescribedBy}
        aria-expanded={open}
        onKeyDown={openFromKey}
        disabled={disabled === true || status === 'pending'}
        className={cn(
          'flex w-full items-center justify-between gap-2 rounded-md border border-input bg-transparent px-2 py-1 text-left text-sm disabled:cursor-not-allowed disabled:opacity-60',
          wrapOnPhone ? 'min-h-9 md:h-9' : 'h-9'
        )}
      >
        <span
          className={
            wrapOnPhone ? 'min-w-0 break-words md:truncate' : 'truncate'
          }
        >
          {status === 'pending' && !label
            ? t('review.items.categoryLoading')
            : (label ?? emptyLabel ?? t('review.items.categoryPlaceholder'))}
        </span>
        <ChevronsUpDown aria-hidden className="h-4 w-4 shrink-0 opacity-50" />
      </button>
    </PopoverTrigger>
  );

  return (
    <Popover open={open} onOpenChange={onOpenChange}>
      {overflowTooltip ? (
        <OverflowTooltip text={label ?? ''}>{trigger}</OverflowTooltip>
      ) : (
        trigger
      )}
      <PopoverContent
        inline
        onOpenAutoFocus={focusSearchAtEnd}
        className="w-[var(--radix-popover-trigger-width)] min-w-64"
      >
        <Command shouldFilter={false} defaultValue={current}>
          <CommandInput
            aria-label={t('review.items.categorySearch')}
            placeholder={t('review.items.categorySearch')}
            value={query}
            onValueChange={setQuery}
          />
          <CommandList>
            {status === 'error' ? (
              <div className="flex items-center justify-between gap-2 px-2 py-1.5 text-sm">
                <span>{t('review.items.categoryError')}</span>
                <button
                  type="button"
                  className="text-primary underline"
                  onClick={refetch}
                >
                  {t('review.items.categoryRetry')}
                </button>
              </div>
            ) : (
              <CategoryOptions
                query={query}
                tree={tree}
                sections={sections}
                recent={recent}
                current={current}
                onPick={pick}
              />
            )}
          </CommandList>
        </Command>
      </PopoverContent>
    </Popover>
  );
}
