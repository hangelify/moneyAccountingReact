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
