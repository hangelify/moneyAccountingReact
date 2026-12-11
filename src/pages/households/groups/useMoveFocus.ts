import { useEffect, useRef } from 'react';
import type { CategoryGroupList } from '@/types/categoryGroups';

export interface MoveFocus {
  /** Registers the «⋯» of a category, so that focus can go to it. */
  menuButton: (categoryId: string) => (el: HTMLButtonElement | null) => void;
  /** A move of this category begins: a dialog gives focus back to it. */
  onStart: (categoryId: string) => void;
  /** It has moved: focus goes to `next`, or to "New group" without one. */
  onMoved: (next: string | undefined) => void;
  /** For `onCloseAutoFocus` of a dialog shown during the move. */
  returnFocus: (event: Event) => void;
}

/** Keeps focus, and the page, in place while categories leave the card. */
export function useMoveFocus(
  list: CategoryGroupList,
  focusNew: (options?: FocusOptions) => void
): MoveFocus {
  const buttons = useRef(new Map<string, HTMLButtonElement>());
  const shown = useRef(list);
  const afterMove = useRef<{ next: string | undefined } | null>(null);
  const afterDialog = useRef<string | undefined>(undefined);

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

  return {
    menuButton: (id) => (el) => {
      if (el) buttons.current.set(id, el);
      else buttons.current.delete(id);
    },
    onStart: (id) => {
      afterDialog.current = id;
    },
    onMoved: (next) => {
      afterMove.current = { next };
      afterDialog.current = next;
    },
    returnFocus: (event) => {
      event.preventDefault();
      focusCategory(afterDialog.current);
    },
  };
}
