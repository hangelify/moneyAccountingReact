import { useEffect, useRef } from 'react';
import { useTranslation } from 'react-i18next';
import { ApiError } from '@/auth/apiError';
import { isHouseholdForbidden } from '@/auth/isHouseholdForbidden';
import { toast } from '@/components/ui/use-toast';
import { useMoveCategory } from '@/hooks/useCategoryGroups';
import type {
  CategoryGroup,
  CategoryGroupList,
  CategoryRef,
} from '@/types/categoryGroups';

/** A card as the source or the target of a move; null = "No group". */
export type GroupRef = Pick<CategoryGroup, 'id' | 'name'> | null;

export interface CategoryMover {
  /** A move is being saved; no other starts meanwhile. */
  saving: boolean;
  move: (category: CategoryRef, from: GroupRef, to: GroupRef) => void;
  /** Registers the «⋯» of a category, so that focus can go to it. */
  menuButton: (categoryId: string) => (el: HTMLButtonElement | null) => void;
}

/** The next category of the same card, else the previous one. */
function neighbourOf(
  { groups, ungrouped }: CategoryGroupList,
  id: string
): string | undefined {
  const cards = [...groups.map((g) => g.categories), ungrouped];
  const card = cards.find((c) => c.some((x) => x.id === id)) ?? [];
  const index = card.findIndex((x) => x.id === id);
  return (card[index + 1] ?? card[index - 1])?.id;
}

/** Moves categories between the cards and tells how it went. Focus stays in
 *  the card, so that categories can be sorted one after another. */
export function useCategoryMover(
  hid: string,
  list: CategoryGroupList,
  focusNew: (options?: FocusOptions) => void
): CategoryMover {
  const { t } = useTranslation('categoryGroups');
  const mutation = useMoveCategory(hid);
  const buttons = useRef(new Map<string, HTMLButtonElement>());

  const afterMove = useRef<{ next: string | undefined } | null>(null);
  const shown = useRef(list);

  const focusCategory = (id: string | undefined): void => {
    const button = id === undefined ? undefined : buttons.current.get(id);
    if (button) button.focus({ preventScroll: true });
    else focusNew({ preventScroll: true });
  };

  // Once the list shows the move: the row, and focus with it, is gone then.
  // Focus that is somewhere else was put there by the user.
  useEffect(() => {
    if (shown.current === list) return;
    shown.current = list;
    const after = afterMove.current;
    afterMove.current = null;
    if (after && document.activeElement === document.body) {
      focusCategory(after.next);
    }
  });

  const move: CategoryMover['move'] = (category, from, to) => {
    if (mutation.isPending) return;
    const next = neighbourOf(list, category.id);
    mutation.mutate(
      { category, from: from?.id ?? null, to: to?.id ?? null },
      {
        onSuccess: () => {
          afterMove.current = { next };
          toast({
            title: to
              ? t('move.moved', { category: category.name, group: to.name })
              : t('move.removed', { category: category.name }),
          });
        },
        onError: (error) => {
          // The household provider handles 403 for every mutation.
          if (isHouseholdForbidden(error)) return;
          const gone = error instanceof ApiError && error.status === 404;
          toast({
            variant: 'destructive',
            title: t(gone ? 'move.gone' : 'move.failed'),
          });
        },
      }
    );
  };

  return {
    saving: mutation.isPending,
    move,
    menuButton: (id) => (el) => {
      if (el) buttons.current.set(id, el);
      else buttons.current.delete(id);
    },
  };
}
