// Digits with at most one `.` or `,`: what a user may have typed so far.
const DRAFT = /^\d*(?:[.,]\d*)?$/;
const SIGNED_DRAFT = /^-?\d*(?:[.,]\d*)?$/;

/**
 * Whether `text` is a decimal, possibly half-typed (`12.`, or `-` when
 * negatives are allowed).
 */
export function isDecimalDraft(text: string, allowNegative = false): boolean {
  return (allowNegative ? SIGNED_DRAFT : DRAFT).test(text);
}

/**
 * The number in a typed decimal, accepting `,` as the separator (ru locale).
 * Null when nothing is typed or the text is not a plain decimal. Reads a
 * minus anywhere: the server can send one in a field that can't be typed
 * negative.
 */
export function parseDecimal(text: string): number | null {
  const trimmed = text.trim();
  if (!isDecimalDraft(trimmed, true) || !/\d/.test(trimmed)) return null;
  return Number(trimmed.replace(',', '.'));
}
