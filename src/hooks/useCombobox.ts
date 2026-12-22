import { useState, type KeyboardEvent } from 'react';
import { openingQuery } from '@/lib/comboboxKeys';

export interface ComboboxState {
  open: boolean;
  query: string;
  setQuery: (q: string) => void;
  onOpenChange: (next: boolean) => void;
  /** onKeyDown for the trigger: a typed character opens the list and starts the search. */
  openFromKey: (e: KeyboardEvent<HTMLButtonElement>) => void;
  /** Closes the list after a pick, with focus back on the trigger. */
  close: () => void;
  /** ref for the trigger button. */
  setTrigger: (el: HTMLButtonElement | null) => void;
}

/** Open state and search of a popover combobox opened from its trigger. */
export function useCombobox(): ComboboxState {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  // Kept in state, not a ref: the pick handlers are made during render.
  const [trigger, setTrigger] = useState<HTMLButtonElement | null>(null);

  const onOpenChange = (next: boolean): void => {
    setOpen(next);
    if (!next) setQuery('');
  };
  const openFromKey = (e: KeyboardEvent<HTMLButtonElement>): void => {
    if (open) return;
    const start = openingQuery(e);
    if (start === null) return;
    e.preventDefault();
    setQuery(start);
    setOpen(true);
  };
  // Focus goes back at once: Radix does it a tick later, and a Tab pressed
  // in between would be lost.
  const close = (): void => {
    trigger?.focus();
    onOpenChange(false);
  };
  return {
    open,
    query,
    setQuery,
    onOpenChange,
    openFromKey,
    close,
    setTrigger,
  };
}
