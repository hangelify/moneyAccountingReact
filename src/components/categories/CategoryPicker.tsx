import { useState } from 'react';
import type { KeyboardEvent, ReactElement } from 'react';
import { useTranslation } from 'react-i18next';
import { Check, ChevronsUpDown } from 'lucide-react';
import { useCategoryTree } from '@/hooks/useCategoryTree';
import { filterTree } from '@/hooks/categoryTree';
import { formatLineCategory } from '@/lib/lineCategory';
import { cn } from '@/lib/utils';
import { focusSearchAtEnd, openingQuery } from '@/lib/comboboxKeys';
import { OverflowTooltip } from '@/components/common/OverflowTooltip';
import {
  Command,
  CommandEmpty,
  CommandInput,
  CommandItem,
  CommandList,
} from '@/components/ui/command';
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from '@/components/ui/popover';
import type { CategoryRef, SubCategoryRef } from '@/types/bills';
import type { RecentCategory } from '@/types/categories';

export interface CategoryValue {
  category: CategoryRef | null;
  sub_category: SubCategoryRef | null;
}

interface CategoryPickerProps {
  value: CategoryValue;
  onChange: (next: CategoryValue) => void;
  disabled?: boolean;
  id?: string;
  'aria-label'?: string | undefined;
  // Show the full value in a tooltip when the trigger cuts it off.
  overflowTooltip?: boolean;
  // The trigger's text when there's no value; defaults to a placeholder.
  emptyLabel?: string;
  // Listed first while the search is empty; bill lines don't pass it.
  recent?: RecentCategory[] | undefined;
}

const NONE = 'none';

function recentValue(r: RecentCategory): CategoryValue {
  return {
    category: r.category,
    sub_category: r.sub_category && {
      ...r.sub_category,
      category_name: r.category.name,
    },
  };
}

// The row a value sits on. A sub-category wins, so an old line without its
// category still has its row checked.
function rowKey(value: CategoryValue): string {
  if (value.sub_category) return `s:${value.sub_category.id}`;
  if (value.category) return `c:${value.category.id}`;
  return NONE;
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
  overflowTooltip,
  emptyLabel,
  recent,
}: CategoryPickerProps): ReactElement {
  const { t } = useTranslation('bills');
  const { status, tree, refetch } = useCategoryTree();
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  // Picking returns focus to the trigger at once: Radix does it a tick later,
  // and a Tab pressed in between would be lost.
  const [triggerEl, setTrigger] = useState<HTMLButtonElement | null>(null);

  const current = rowKey(value);
  const label = formatLineCategory(value);
  const visible = filterTree(tree, query);

  const handleOpenChange = (next: boolean): void => {
    setOpen(next);
    if (!next) setQuery('');
  };

  // The list opens from the keyboard too; a typed character starts the search.
  const openFromKey = (e: KeyboardEvent<HTMLButtonElement>): void => {
    if (open) return;
    const start = openingQuery(e);
    if (start === null) return;
    e.preventDefault();
    setQuery(start);
    setOpen(true);
  };

  const pick = (next: CategoryValue): void => {
    triggerEl?.focus();
    onChange(next);
    handleOpenChange(false);
  };

  const row = (
    key: string,
    text: string,
    indent: boolean,
    next: CategoryValue
  ): ReactElement => (
    <CommandItem
      key={key}
      value={key}
      data-current={key === current ? 'true' : undefined}
      className={indent ? 'pl-6' : 'font-semibold'}
      onSelect={() => pick(next)}
    >
      <span className="flex-1 truncate">{text}</span>
      <Check
        aria-hidden
        className={cn('h-4 w-4', key === current ? 'opacity-100' : 'opacity-0')}
      />
    </CommandItem>
  );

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
        aria-expanded={open}
        onKeyDown={openFromKey}
        disabled={disabled === true || status === 'pending'}
        className="flex h-9 w-full items-center justify-between gap-2 rounded-md border border-input bg-transparent px-2 py-1 text-left text-sm disabled:cursor-not-allowed disabled:opacity-60"
      >
        <span className="truncate">
          {status === 'pending' && !label
            ? t('review.items.categoryLoading')
            : (label ?? emptyLabel ?? t('review.items.categoryPlaceholder'))}
        </span>
        <ChevronsUpDown aria-hidden className="h-4 w-4 shrink-0 opacity-50" />
      </button>
    </PopoverTrigger>
  );

  return (
    <Popover open={open} onOpenChange={handleOpenChange}>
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
              <>
                <CommandEmpty>{t('review.items.categoryEmpty')}</CommandEmpty>
                {!query && recent && recent.length > 0 && (
                  <>
                    <div className="px-2 py-1.5 text-xs font-medium text-muted-foreground">
                      {t('review.items.categoryRecent')}
                    </div>
                    {recent.map((r) => {
                      const next = recentValue(r);
                      return row(
                        `r:${rowKey(next)}`,
                        formatLineCategory(next) ?? '',
                        false,
                        next
                      );
                    })}
                  </>
                )}
                {!query.trim() &&
                  row(NONE, t('review.items.categoryNone'), false, {
                    category: null,
                    sub_category: null,
                  })}
                {visible.flatMap((node) => {
                  const category = { id: node.id, name: node.name };
                  return [
                    row(`c:${node.id}`, node.name, false, {
                      category,
                      sub_category: null,
                    }),
                    ...node.subs.map((sub) =>
                      row(`s:${sub.id}`, sub.name, true, {
                        category,
                        sub_category: {
                          id: sub.id,
                          name: sub.name,
                          category_name: node.name,
                        },
                      })
                    ),
                  ];
                })}
              </>
            )}
          </CommandList>
        </Command>
      </PopoverContent>
    </Popover>
  );
}
