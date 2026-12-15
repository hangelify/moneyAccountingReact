import type { BillField } from './billEditErrors';

/**
 * Focuses a field of the bill form. A line is rendered twice, as a table row
 * and as a phone card, and focusing the hidden one does nothing.
 */
export function focusBillField(field: BillField): void {
  const found = [
    ...document.querySelectorAll<HTMLElement>(`[data-bill-field="${field}"]`),
  ];
  // jsdom has no layout, so there the first one stands in.
  const visible = found.find((el) => el.offsetParent !== null) ?? found[0];
  visible?.focus();
}
