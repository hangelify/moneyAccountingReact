import type { KeyboardEvent } from 'react';

/**
 * Whether a key pressed on a closed combobox's trigger opens its list, and
 * the search to start with: ArrowDown, Enter and Space open it empty, a
 * printable character opens it with that character. Null: leave the key be.
 */
export function openingQuery(e: KeyboardEvent): string | null {
  if (e.key === 'ArrowDown' || e.key === 'Enter' || e.key === ' ') return '';
  const printable = e.key.length === 1 && !e.ctrlKey && !e.metaKey && !e.altKey;
  return printable ? e.key : null;
}

/**
 * For a popover's onOpenAutoFocus: focus its search with the caret at the
 * end. The default selects the text, so the letter that opened the list
 * would be replaced by the next one typed.
 */
export function focusSearchAtEnd(e: Event): void {
  const target = e.currentTarget;
  const input =
    target instanceof HTMLElement ? target.querySelector('input') : null;
  if (!input) return;
  e.preventDefault();
  input.focus();
  const end = input.value.length;
  input.setSelectionRange(end, end);
}
