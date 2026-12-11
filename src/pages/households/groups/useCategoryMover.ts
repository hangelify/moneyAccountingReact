import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { readLimitConflicts, type LimitConflict } from '@/api/limitConflicts';
import { ApiError } from '@/auth/apiError';
import { isHouseholdForbidden } from '@/auth/isHouseholdForbidden';
import { toast } from '@/components/ui/use-toast';
import { useMoveCategory } from '@/hooks/useCategoryGroups';
import type {
  CategoryGroup,
  CategoryGroupList,
  CategoryRef,
} from '@/types/categoryGroups';
import { useMoveFocus, type MoveFocus } from './useMoveFocus';

/** A card as the source or the target of a move; null = "No group". */
export type GroupRef = Pick<CategoryGroup, 'id' | 'name'> | null;

interface Move {
  category: CategoryRef;
  from: GroupRef;
  to: GroupRef;
  /** The category that gets focus after it. */
  next: string | undefined;
}

/** A move the server refused: the category and the group both have a limit. */
export interface MoveConflict extends Move {
  to: NonNullable<GroupRef>;
  limits: LimitConflict[];
  /** Not the limits the user has just agreed to end. */
  changed: boolean;
}

export interface CategoryMover extends Pick<
  MoveFocus,
  'menuButton' | 'returnFocus'
> {
  /** A move is being saved; no other starts meanwhile. */
  saving: boolean;
  move: (category: CategoryRef, from: GroupRef, to: GroupRef) => void;
  /** Waits for the user: end these limits or leave the category. */
  conflict: MoveConflict | null;
  confirm: () => Promise<void>;
  cancel: () => void;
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
  const focus = useMoveFocus(list, focusNew);
  const [conflict, setConflict] = useState<MoveConflict | null>(null);

  const save = async (move: Move, agreed?: LimitConflict[]): Promise<void> => {
    const { category, from, to, next } = move;
    try {
      await mutation.mutateAsync({
        category,
        from: from?.id ?? null,
        to: to?.id ?? null,
        ...(agreed && { replaceLimitIds: agreed.map((l) => l.id) }),
      });
    } catch (error) {
      const limits = readLimitConflicts(error);
      if (limits && to) {
        setConflict({ ...move, to, limits, changed: agreed !== undefined });
        return;
      }
      setConflict(null);
      // The household provider handles 403 for every mutation.
      if (isHouseholdForbidden(error)) return;
      const gone = error instanceof ApiError && error.status === 404;
      toast({
        variant: 'destructive',
        title: t(gone ? 'move.gone' : 'move.failed'),
      });
      return;
    }
    focus.onMoved(next);
    setConflict(null);
    toast({
      title: to
        ? t('move.moved', { category: category.name, group: to.name })
        : t('move.removed', { category: category.name }),
    });
  };

  return {
    saving: mutation.isPending,
    move: (category, from, to) => {
      if (mutation.isPending) return;
      focus.onStart(category.id);
      const next = neighbourOf(list, category.id);
      void save({ category, from, to, next });
    },
    conflict,
    confirm: async () => {
      if (conflict) await save(conflict, conflict.limits);
    },
    cancel: () => {
      setConflict(null);
    },
    menuButton: focus.menuButton,
    returnFocus: focus.returnFocus,
  };
}
