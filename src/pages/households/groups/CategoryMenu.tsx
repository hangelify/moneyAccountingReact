import type { ReactElement } from 'react';
import { useTranslation } from 'react-i18next';
import { MoreHorizontal } from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import type { CategoryGroup, CategoryRef } from '@/types/categoryGroups';
import type { GroupRef } from './useCategoryMover';

interface CategoryMenuProps {
  category: CategoryRef;
  /** The card it is in. */
  from: GroupRef;
  groups: CategoryGroup[];
  /** Turns the items off, not the button: that would lose focus. */
  disabled: boolean;
  onMove: (to: GroupRef) => void;
  buttonRef: (el: HTMLButtonElement | null) => void;
}

/** Where a category can go; nothing when there is nowhere. */
export function CategoryMenu({
  category,
  from,
  groups,
  disabled,
  onMove,
  buttonRef,
}: CategoryMenuProps): ReactElement | null {
  const { t } = useTranslation('categoryGroups');
  const targets = groups.filter((g) => g.id !== from?.id);
  if (targets.length === 0 && from === null) return null;
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button
          ref={buttonRef}
          type="button"
          variant="ghost"
          size="icon"
          className="shrink-0"
          aria-label={t('menu.label', { name: category.name })}
        >
          <MoreHorizontal className="h-4 w-4" />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent
        align="end"
        collisionPadding={8}
        className="max-h-[var(--radix-dropdown-menu-content-available-height)] max-w-[min(20rem,calc(100vw-1rem))] overflow-y-auto"
      >
        {targets.length > 0 && (
          <DropdownMenuLabel>{t('move.label')}</DropdownMenuLabel>
        )}
        {targets.map((group) => (
          <DropdownMenuItem
            key={group.id}
            disabled={disabled}
            onSelect={() => {
              onMove(group);
            }}
          >
            <span className="min-w-0 break-words">{group.name}</span>
          </DropdownMenuItem>
        ))}
        {targets.length > 0 && from !== null && <DropdownMenuSeparator />}
        {from !== null && (
          <DropdownMenuItem
            disabled={disabled}
            onSelect={() => {
              onMove(null);
            }}
          >
            {t('move.remove')}
          </DropdownMenuItem>
        )}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
