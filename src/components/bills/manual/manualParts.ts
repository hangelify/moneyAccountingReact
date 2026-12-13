import type { CategoryValue } from '@/components/categories/CategoryPicker';
import type { ManualPart, ManualRow } from './manualRow';
import { rowsToSave } from './manualRow';

const NO_TARGET: CategoryValue = { category: null, sub_category: null };
const cents = (amount: number): number => Math.round(amount * 100);

export function emptyPart(): ManualPart {
  return { category: NO_TARGET, amount: null, note: '' };
}

/** True when the value names a sub-category, category or group. */
export function hasTarget(value: CategoryValue): boolean {
  return Boolean(value.group ?? value.category ?? value.sub_category);
}

/** Two parts; the row's target (it can have none now) goes to the first. */
export function splitRow(row: ManualRow): ManualRow {
  return {
    ...row,
    category: NO_TARGET,
    parts: [{ ...emptyPart(), category: row.category }, emptyPart()],
  };
}

/** A row with one part left is a plain row again, keeping what it had. */
export function unsplitRow(row: ManualRow): ManualRow {
  const part = row.parts[0] ?? emptyPart();
  return {
    ...row,
    category: part.category,
    amount: row.amount ?? part.amount,
    note: row.note.trim() ? row.note : part.note,
    parts: [],
  };
}

/** The row's amount not yet given to a part, in cents; null without one. */
export function remainderCents(row: ManualRow): number | null {
  if (row.amount === null) return null;
  const given = row.parts.reduce(
    (sum, p) => sum + (p.amount === null ? 0 : cents(p.amount)),
    0
  );
  return cents(row.amount) - given;
}

/** Adds the remainder (or takes an overshoot) to part `index`, ≥ 0.01. */
export function giveRemainder(row: ManualRow, index: number): ManualRow {
  const left = remainderCents(row);
  const part = row.parts[index];
  if (left === null || !part) return row;
  const next = Math.max(1, cents(part.amount ?? 0) + left) / 100;
  return {
    ...row,
    parts: row.parts.map((p, i) => (i === index ? { ...p, amount: next } : p)),
  };
}

/**
 * Split rows (among those to save) whose parts don't add up. A row without
 * an amount isn't counted: saving says the amount is missing instead.
 */
export function unbalancedCount(rows: ManualRow[]): number {
  return rowsToSave(rows).filter((row) => {
    const left = remainderCents(row);
    return row.parts.length > 0 && left !== null && left !== 0;
  }).length;
}
