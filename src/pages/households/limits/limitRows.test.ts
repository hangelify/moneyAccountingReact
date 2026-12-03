import { describe, it, expect } from 'vitest';
import { buildLimitRows } from './limitRows';
import { makeCategory, makeLimit } from './testLimits';

describe('buildLimitRows', () => {
  const categories = [
    makeCategory('c3', 'Transport'),
    makeCategory('c1', 'Food'),
    makeCategory('c2', 'Rent'),
  ];
  const food = makeLimit();
  const rent = makeLimit({
    id: 'l2',
    category_id: 'c2',
    category_name: 'Rent',
    effective_to: '2026-12-01',
  });
  const archived = makeLimit({
    id: 'l3',
    category_id: 'x',
    category_name: 'Old',
    category_archived: true,
  });

  it('orders limited, then unlimited, then archived, by name', () => {
    const rows = buildLimitRows(categories, [archived, rent, food], 'EUR');
    expect(rows.map((r) => [r.name, r.state])).toEqual([
      ['Food', 'active'],
      ['Rent', 'ending'],
      ['Transport', 'none'],
      ['Old', 'archived'],
    ]);
    expect(rows[2]?.limit).toBeNull();
    expect(rows[0]?.limit).toBe(food);
  });

  it('flags a limit in another currency than the budget', () => {
    const rows = buildLimitRows(
      categories,
      [makeLimit({ currency: 'USD' })],
      'EUR'
    );
    expect(rows[0]?.otherCurrency).toBe(true);
    expect(rows[1]?.otherCurrency).toBe(false);
  });

  describe('history', () => {
    const foodOld = makeLimit({
      id: 'h1',
      effective_from: '2026-01-01',
      effective_to: '2026-11-01',
    });
    const foodNew = makeLimit({ id: 'h2', effective_from: '2026-11-01' });

    it('attaches history entries to each row', () => {
      const rows = buildLimitRows(categories, [food], 'EUR', [
        foodOld,
        foodNew,
      ]);
      expect(rows.find((r) => r.categoryId === 'c1')?.history.length).toBe(2);
      expect(rows.find((r) => r.categoryId === 'c2')?.history).toEqual([]);
    });

    it('adds an archived row for a deleted category known only from history', () => {
      const gone = makeLimit({
        id: 'h3',
        category_id: 'gone',
        category_name: 'Gym',
        category_archived: true,
        effective_from: '2026-01-01',
        effective_to: '2026-06-01',
      });
      const rows = buildLimitRows(categories, [food], 'EUR', [gone]);
      const last = rows[rows.length - 1];
      expect(last).toMatchObject({
        categoryId: 'gone',
        name: 'Gym',
        limit: null,
        state: 'archived',
        otherCurrency: false,
      });
      expect(last?.history).toHaveLength(1);
    });

    it('names a history-only row after its latest version', () => {
      const newer = makeLimit({
        id: 'h5',
        category_id: 'gone',
        category_name: 'Gym (new)',
        category_archived: true,
        effective_from: '2026-04-01',
        effective_to: '2026-06-01',
      });
      const older = makeLimit({
        id: 'h6',
        category_id: 'gone',
        category_name: 'Gym (old)',
        category_archived: true,
        effective_from: '2026-01-01',
        effective_to: '2026-04-01',
      });
      const rows = buildLimitRows(categories, [food], 'EUR', [newer, older]);
      expect(rows.find((r) => r.categoryId === 'gone')?.name).toBe('Gym (new)');
    });

    it('ignores history-only versions of a category still in the budget', () => {
      const old = makeLimit({
        id: 'h4',
        category_id: 'c3',
        category_name: 'Transport',
        effective_to: '2026-06-01',
      });
      const rows = buildLimitRows(categories, [food], 'EUR', [old]);
      expect(rows.filter((r) => r.categoryId === 'c3')).toHaveLength(1);
      const row = rows.find((r) => r.categoryId === 'c3');
      expect(row?.state).toBe('none');
      expect(row?.history).toHaveLength(1);
    });

    it('without history every row has empty history', () => {
      const rows = buildLimitRows(categories, [food], 'EUR');
      expect(rows.every((r) => r.history.length === 0)).toBe(true);
    });
  });
});
