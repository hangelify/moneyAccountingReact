import { useState, type DragEvent, type HTMLAttributes } from 'react';
import { useMediaQuery } from '@/lib/useMediaQuery';
import type { CategoryRef } from '@/types/categoryGroups';
import type { CategoryMover, GroupRef } from './useCategoryMover';

type DragProps = HTMLAttributes<HTMLElement>;

/** What one card needs for dragging categories out of it and into it. */
export interface CardDrag {
  /** A category of another card is over this one. */
  over: boolean;
  /** False while something is being saved. */
  enabled: boolean;
  card: Pick<DragProps, 'onDragOver' | 'onDragLeave' | 'onDrop'>;
  row: (category: CategoryRef) => Pick<DragProps, 'onDragStart' | 'onDragEnd'>;
}

/** Marks our drags. A row that goes away while dragged gets no `dragend`, so
 *  remembering the category alone doesn't tell that it is still on its way. */
const CATEGORY_TYPE = 'application/x-category';

const carriesCategory = (event: DragEvent<HTMLElement>): boolean =>
  event.dataTransfer.types.includes(CATEGORY_TYPE);

const idOf = (card: GroupRef): string | null => card?.id ?? null;

/** Leaving the card itself, not one of the elements inside it. */
const isLeaving = ({
  currentTarget,
  relatedTarget,
}: DragEvent<HTMLElement>): boolean =>
  !(relatedTarget instanceof Node && currentTarget.contains(relatedTarget));

/** Dragging categories between cards with the mouse. Undefined for a card
 *  without a precise pointer: a long press on a phone must not start a drag,
 *  the menu does the same there. */
export function useCategoryDrag(
  move: CategoryMover['move'],
  busy: boolean
): (card: GroupRef) => CardDrag | undefined {
  const precise = useMediaQuery('(pointer: fine)');
  const [dragged, setDragged] = useState<{
    category: CategoryRef;
    from: GroupRef;
  } | null>(null);
  /** The card under the pointer; undefined when there is none. */
  const [over, setOver] = useState<string | null | undefined>(undefined);

  const end = (): void => {
    setDragged(null);
    setOver(undefined);
  };

  return (card) => {
    if (!precise) return undefined;
    const id = idOf(card);
    // Anything else, a file too, is none of ours.
    const accepted =
      dragged !== null && !busy && idOf(dragged.from) !== id ? dragged : null;
    return {
      over: accepted !== null && over === id,
      enabled: !busy,
      card: {
        onDragOver: (event) => {
          if (!accepted || !carriesCategory(event)) return;
          event.preventDefault();
          event.dataTransfer.dropEffect = 'move';
          setOver(id);
        },
        onDragLeave: (event) => {
          if (isLeaving(event)) setOver(undefined);
        },
        onDrop: (event) => {
          if (!accepted || !carriesCategory(event)) return;
          event.preventDefault();
          end();
          move(accepted.category, accepted.from, card);
        },
      },
      row: (category) => ({
        onDragStart: (event) => {
          event.dataTransfer.effectAllowed = 'move';
          // Firefox starts no drag without data.
          event.dataTransfer.setData('text/plain', category.name);
          event.dataTransfer.setData(CATEGORY_TYPE, category.id);
          setDragged({ category, from: card });
        },
        onDragEnd: end,
      }),
    };
  };
}
