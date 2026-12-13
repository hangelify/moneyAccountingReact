import { describe, expect, it } from 'vitest';
import { emptyRow, type ManualPart, type ManualRow } from './manualRow';
import {
  emptyPart,
  giveRemainder,
  remainderCents,
  splitRow,
  unbalancedCount,
  unsplitRow,
} from './manualParts';

const dairy = {
  category: { id: 'c1', name: 'Dairy' },
  sub_category: null,
  group: null,
};
const groceries = {
  group: { id: 'g1', name: 'Groceries' },
  category: null,
  sub_category: null,
};
const part = (
  amount: number | null,
  patch: Partial<ManualPart> = {}
): ManualPart => ({
  ...emptyPart(),
  amount,
  ...patch,
});
const split = (amount: number | null, parts: ManualPart[]): ManualRow => ({
  ...emptyRow(),
  amount,
  parts,
});

describe('splitRow', () => {
  it("moves the row's target into the first of two parts", () => {
    const row = { ...emptyRow(), amount: 100, category: dairy };
    const next = splitRow(row);
    expect(next.category).toEqual(emptyRow().category);
    expect(next.parts).toEqual([
      { category: dairy, amount: null, note: '' },
      emptyPart(),
    ]);
    expect(next.amount).toBe(100);
  });
});

describe('unsplitRow', () => {
  it('gives the last part its target back to the row and keeps a typed amount', () => {
    const row = split(100, [part(30, { category: dairy, note: 'milk' })]);
    expect(unsplitRow(row)).toMatchObject({
      parts: [],
      category: dairy,
      amount: 100,
      note: 'milk',
    });
  });

  it("takes the part's amount into an empty row amount", () => {
    expect(unsplitRow(split(null, [part(30)])).amount).toBe(30);
  });

  it("keeps the row's own note", () => {
    const row = { ...split(100, [part(30, { note: 'milk' })]), note: 'shop' };
    expect(unsplitRow(row).note).toBe('shop');
  });
});

describe('remainderCents', () => {
  it('is the row amount less the parts, in cents', () => {
    expect(remainderCents(split(100, [part(27), part(30)]))).toBe(4300);
    expect(remainderCents(split(100, [part(27), part(30), part(43.01)]))).toBe(
      -1
    );
    expect(remainderCents(split(0.3, [part(0.1), part(0.2)]))).toBe(0);
  });

  it('is null without a row amount', () => {
    expect(remainderCents(split(null, [part(27), part(30)]))).toBeNull();
  });
});

describe('giveRemainder', () => {
  it('adds the remainder to an empty part', () => {
    const row = split(100, [part(27), part(30), part(null)]);
    expect(giveRemainder(row, 2).parts[2]?.amount).toBe(43);
  });

  it('takes an overshoot off the part, not below 0.01', () => {
    expect(
      giveRemainder(split(100, [part(60), part(50)]), 0).parts[0]?.amount
    ).toBe(50);
    expect(
      giveRemainder(split(100, [part(3), part(102)]), 0).parts[0]?.amount
    ).toBeCloseTo(0.01, 10);
  });
});

describe('unbalancedCount', () => {
  it('counts split rows whose parts do not add up', () => {
    expect(
      unbalancedCount([
        split(100, [part(27), part(73)]),
        split(100, [part(27), part(30)]),
        { ...emptyRow(), amount: 5, category: groceries },
      ])
    ).toBe(1);
  });

  it('leaves out a split row without an amount: its amount error says why', () => {
    expect(unbalancedCount([split(null, [part(1), part(2)])])).toBe(0);
  });
});
