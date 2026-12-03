import { describe, it, expect, vi, afterEach } from 'vitest';
import type { Household } from '@/types/households';
import {
  pickActiveHousehold,
  readRememberedHouseholdId,
  writeRememberedHouseholdId,
} from './pickActiveHousehold';

const h = (id: string): Household => ({
  id,
  name: id,
  original_name: id,
  currency: 'EUR',
  role: 'owner',
  created_at: '2026-06-03T12:00:00.000Z',
  member_count: 1,
  bill_count: 0,
});

describe('pickActiveHousehold', () => {
  const list = [h('a'), h('b')];

  it('returns the remembered household when present', () => {
    expect(pickActiveHousehold(list, 'b')).toBe(list[1]);
  });
  it('falls back to the first for a stale id', () => {
    expect(pickActiveHousehold(list, 'gone')).toBe(list[0]);
  });
  it('falls back to the first for null', () => {
    expect(pickActiveHousehold(list, null)).toBe(list[0]);
  });
  it('returns null for an empty list', () => {
    expect(pickActiveHousehold([], 'a')).toBeNull();
  });
  it('falls back to the copy of a remembered id', () => {
    const copy = { ...h('c'), copied_from: 'gone' };
    expect(pickActiveHousehold([h('a'), copy], 'gone')).toBe(copy);
  });
  it('prefers an exact id over a copy of it', () => {
    const copy = { ...h('c'), copied_from: 'a' };
    const exact = h('a');
    expect(pickActiveHousehold([copy, exact], 'a')).toBe(exact);
  });
  it('null remembered never matches copied_from: null', () => {
    const first = h('a');
    const plain = { ...h('p'), copied_from: null };
    expect(pickActiveHousehold([first, plain], null)).toBe(first);
  });
});

describe('remembered household id storage', () => {
  afterEach(() => {
    vi.restoreAllMocks();
    localStorage.clear();
  });

  it('round-trips and removes on null', () => {
    writeRememberedHouseholdId('h1');
    expect(readRememberedHouseholdId()).toBe('h1');
    writeRememberedHouseholdId(null);
    expect(readRememberedHouseholdId()).toBeNull();
  });

  it('readRememberedHouseholdId returns null when localStorage throws', () => {
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
      throw new Error();
    });
    expect(readRememberedHouseholdId()).toBeNull();
  });

  it('writeRememberedHouseholdId does not throw when localStorage throws', () => {
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error();
    });
    vi.spyOn(Storage.prototype, 'removeItem').mockImplementation(() => {
      throw new Error();
    });
    expect(() => writeRememberedHouseholdId('h1')).not.toThrow();
    expect(() => writeRememberedHouseholdId(null)).not.toThrow();
  });
});
