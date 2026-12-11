import { useRef, useState, type ReactElement } from 'react';
import { useTranslation } from 'react-i18next';
import { MoreHorizontal } from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import type { CategoryGroup } from '@/types/categoryGroups';
import { DeleteGroupDialog } from './DeleteGroupDialog';
import { GroupNameDialog } from './GroupNameDialog';

interface GroupMenuProps {
  hid: string;
  group: CategoryGroup;
  /** Undefined when the group can't go there (now). */
  onMoveUp: (() => void) | undefined;
  onMoveDown: (() => void) | undefined;
  /** Moves focus on when this card, and its button, is gone. */
  onDeleted: () => void;
}

/** The actions on one group and the dialogs they open. */
export function GroupMenu({
  hid,
  group,
  onMoveUp,
  onMoveDown,
  onDeleted,
}: GroupMenuProps): ReactElement {
  const { t } = useTranslation('categoryGroups');
  const [renaming, setRenaming] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const menuButton = useRef<HTMLButtonElement>(null);

  // The menu item that opened the dialog is gone by the time it closes.
  const returnFocus = (event: Event): void => {
    event.preventDefault();
    if (menuButton.current) menuButton.current.focus();
    else onDeleted();
  };

  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button
            ref={menuButton}
            type="button"
            variant="ghost"
            size="icon"
            aria-label={t('menu.label', { name: group.name })}
          >
            <MoreHorizontal className="h-4 w-4" />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end">
          <DropdownMenuItem
            onSelect={() => {
              setRenaming(true);
            }}
          >
            {t('menu.rename')}
          </DropdownMenuItem>
          <DropdownMenuItem
            disabled={onMoveUp === undefined}
            onSelect={() => onMoveUp?.()}
          >
            {t('menu.moveUp')}
          </DropdownMenuItem>
          <DropdownMenuItem
            disabled={onMoveDown === undefined}
            onSelect={() => onMoveDown?.()}
          >
            {t('menu.moveDown')}
          </DropdownMenuItem>
          <DropdownMenuItem
            onSelect={() => {
              setDeleting(true);
            }}
          >
            {t('menu.delete')}
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
      <GroupNameDialog
        hid={hid}
        group={group}
        open={renaming}
        onOpenChange={setRenaming}
        onCloseAutoFocus={returnFocus}
      />
      {deleting && (
        <DeleteGroupDialog
          hid={hid}
          group={group}
          onClose={() => {
            setDeleting(false);
          }}
          onCloseAutoFocus={returnFocus}
        />
      )}
    </>
  );
}
