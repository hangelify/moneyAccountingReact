import { describe, it, expect } from 'vitest';
import { makeGroupLimit } from '@/test/groupLimit';
import type { CategoryGroup, CategoryGroupList } from '@/types/categoryGroups';
import type { CategoryLimit } from '@/types/categoryLimits';
import { buildLimitSections, type LimitRowModel } from './limitRows';
import { makeLimit } from './testLimits';

const group = (
  id: string,
  name: string,
  categories: [string, string][] = []
): CategoryGroup => ({
  id,
  name,
  sort_order: 0,
  template_key: null,
  created_at: '2026-01-01T00:00:00Z',
  updated_at: '2026-01-01T00:00:00Z',
  categories: categories.map(([cid, cname]) => ({ id: cid, name: cname })),
});

const list = (
  groups: CategoryGroup[],
  ungrouped: [string, string][] = []
): CategoryGroupList => ({
  groups,
  ungrouped: ungrouped.map(([id, name]) => ({ id, name })),
});

describe('buildLimitSections', () => {
  const groups = list(
    [
      group('g2', 'Home', [['c4', 'Kitchen']]),
      group('g1', 'Groceries', [
        ['c1', 'Food'],
        ['c5', 'Dairy'],
      ]),
    ],
    [['c3', 'Transport']]
  );
  const food = makeLimit();

  it('puts groups in server order with their categories, then No group', () => {
    const sections = buildLimitSections(
      list(
        [
          group('g2', 'Home', [['k', 'Kitchen']]),
          group('g1', 'Groceries', [
            ['b', 'Bread'],
            ['d', 'Dairy'],
          ]),
        ],
        [['o', 'Office']]
      ),
      [],
      'EUR'
    );
    expect(sections.map((s) => s.kind)).toEqual([
      'group',
      'group',
      'ungrouped',
    ]);
    expect(
      sections.flatMap((s) => (s.kind === 'group' ? [s.group.target.name] : []))
    ).toEqual(['Home', 'Groceries']);
  });

  it('orders limited before unlimited, by name, inside a group', () => {
    const sections = buildLimitSections(
      list([
        group('g1', 'Groceries', [
          ['c1', 'Dairy'],
          ['c2', 'Bread'],
          ['c3', 'Apples'],
        ]),
      ]),
      [makeLimit({ category_id: 'c1', category_name: 'Dairy' })],
      'EUR'
    );
    expect(sections[0]?.rows.map((r) => r.target.name)).toEqual([
      'Dairy',
      'Apples',
      'Bread',
    ]);
  });

  it('shows a group without categories', () => {
    const sections = buildLimitSections(list([group('g3', 'Pets')]), [], 'EUR');
    expect(sections).toHaveLength(1);
    expect(sections[0]?.rows).toEqual([]);
  });

  it('gives a group its limit', () => {
    const sections = buildLimitSections(groups, [makeGroupLimit('g1')], 'EUR');
    const section = sections.find(
      (s) => s.kind === 'group' && s.group.target.id === 'g1'
    );
    expect(section?.kind === 'group' && section.group).toMatchObject({
      state: 'active',
      limit: { amount: 400 },
    });
  });

  it('keeps two limits of groups apart', () => {
    const sections = buildLimitSections(
      groups,
      [makeGroupLimit('g1'), makeGroupLimit('g2', 'Home')],
      'EUR'
    );
    const ids = sections.flatMap((s) =>
      s.kind === 'group' ? [[s.group.target.id, s.group.limit?.id]] : []
    );
    expect(ids).toEqual([
      ['g2', 'limit-g2'],
      ['g1', 'limit-g1'],
    ]);
  });

  it("shows a group limit of a group the list doesn't know yet", () => {
    const sections = buildLimitSections(
      groups,
      [makeGroupLimit('g9', 'Travel')],
      'EUR'
    );
    const last = sections.filter((s) => s.kind === 'group').pop();
    expect(last).toMatchObject({
      kind: 'group',
      group: { target: { type: 'group', id: 'g9', name: 'Travel' } },
      rows: [],
    });
    expect(last?.kind === 'group' && last.group.limit?.id).toBe('limit-g9');
  });

  it('moves limits of deleted categories to Deleted categories', () => {
    const archived = makeLimit({
      id: 'l3',
      category_id: 'x',
      category_name: 'Old',
      category_archived: false,
    });
    const gone = makeLimit({
      id: 'h3',
      category_id: 'gone',
      category_name: 'Gym',
      category_archived: true,
      effective_from: '2026-01-01',
      effective_to: '2026-06-01',
    });
    const sections = buildLimitSections(groups, [food, archived], 'EUR', [
      gone,
    ]);
    const last = sections[sections.length - 1];
    expect(last?.kind).toBe('deleted');
    expect(last?.rows.map((r) => [r.target.name, r.state])).toEqual([
      ['Gym', 'archived'],
      ['Old', 'archived'],
    ]);
    expect(last?.rows[0]?.limit).toBeNull();
    expect(last?.rows[1]?.limit?.category_archived).toBe(true);
    expect(
      buildLimitSections(groups, [food], 'EUR').some(
        (s) => s.kind === 'deleted'
      )
    ).toBe(false);
  });

  it('puts No group only when something is in it', () => {
    const kinds = buildLimitSections(list([group('g1', 'A')]), [], 'EUR').map(
      (s) => s.kind
    );
    expect(kinds).toEqual(['group']);
  });

  it('flags a limit in another currency than the budget', () => {
    const sections = buildLimitSections(
      groups,
      [makeLimit({ currency: 'USD' })],
      'EUR'
    );
    const rows = sections.flatMap((s) => s.rows);
    expect(rows.find((r) => r.target.id === 'c1')?.otherCurrency).toBe(true);
    expect(rows.find((r) => r.target.id === 'c3')?.otherCurrency).toBe(false);
  });

  describe('history', () => {
    const foodOld = makeLimit({
      id: 'h1',
      effective_from: '2026-01-01',
      effective_to: '2026-11-01',
    });
    const foodNew = makeLimit({ id: 'h2', effective_from: '2026-11-01' });
    const rowOf = (
      sections: ReturnType<typeof buildLimitSections>,
      id: string
    ): LimitRowModel | undefined =>
      sections.flatMap((s) => s.rows).find((r) => r.target.id === id);

    it('attaches history entries to each row', () => {
      const sections = buildLimitSections(groups, [food], 'EUR', [
        foodOld,
        foodNew,
      ]);
      expect(rowOf(sections, 'c1')?.history).toHaveLength(2);
      expect(rowOf(sections, 'c5')?.history).toEqual([]);
    });

    it('attaches the history of a group to its row', () => {
      const sections = buildLimitSections(groups, [], 'EUR', [
        makeGroupLimit('g1'),
      ]);
      const g1 = sections.find(
        (s) => s.kind === 'group' && s.group.target.id === 'g1'
      );
      expect(g1?.kind === 'group' && g1.group.history).toHaveLength(1);
    });

    it('names a history-only deleted row after its latest version', () => {
      const mk = (
        id: string,
        name: string,
        from: string,
        to: string
      ): CategoryLimit =>
        makeLimit({
          id,
          category_id: 'gone',
          category_name: name,
          category_archived: true,
          effective_from: from,
          effective_to: to,
        });
      const sections = buildLimitSections(groups, [food], 'EUR', [
        mk('h5', 'Gym (new)', '2026-04-01', '2026-06-01'),
        mk('h6', 'Gym (old)', '2026-01-01', '2026-04-01'),
      ]);
      expect(rowOf(sections, 'gone')?.target.name).toBe('Gym (new)');
    });

    it('ignores history-only versions of a category still in a group', () => {
      const old = makeLimit({
        id: 'h4',
        category_id: 'c3',
        category_name: 'Transport',
        effective_to: '2026-06-01',
      });
      const sections = buildLimitSections(groups, [food], 'EUR', [old]);
      const rows = sections
        .flatMap((s) => s.rows)
        .filter((r) => r.target.id === 'c3');
      expect(rows).toHaveLength(1);
      expect(rows[0]?.state).toBe('none');
      expect(rows[0]?.history).toHaveLength(1);
    });

    it('without history every row has empty history', () => {
      const sections = buildLimitSections(groups, [food], 'EUR');
      expect(
        sections.flatMap((s) => s.rows).every((r) => r.history.length === 0)
      ).toBe(true);
    });
  });

  describe('rule hints', () => {
    const groceries = list(
      [
        group('g1', 'Groceries', [
          ['c1', 'Milk'],
          ['c2', 'Bread'],
          ['c3', 'Fish'],
        ]),
      ],
      [['c9', 'Transport']]
    );
    const hintsOf = (
      sections: ReturnType<typeof buildLimitSections>
    ): Record<string, unknown> =>
      Object.fromEntries(
        sections.flatMap((s) =>
          (s.kind === 'group' ? [s.group, ...s.rows] : s.rows).map((r) => [
            r.target.name,
            r.ruleHint,
          ])
        )
      );

    it("hints the group's limit on its categories", () => {
      const hints = hintsOf(
        buildLimitSections(
          groceries,
          [makeGroupLimit('g1', 'Groceries')],
          'EUR'
        )
      );
      expect(hints.Milk).toEqual({
        kind: 'group',
        name: 'Groceries',
        until: null,
      });
      expect(hints.Groceries).toBeNull();
    });

    it('says until when a removed group limit applies', () => {
      const ending = {
        ...makeGroupLimit('g1', 'Groceries'),
        effective_to: '2027-01-01',
      };
      const hints = hintsOf(buildLimitSections(groceries, [ending], 'EUR'));
      expect(hints.Bread).toEqual({
        kind: 'group',
        name: 'Groceries',
        until: '2027-01-01',
      });
    });

    it('names the categories with limits on the group', () => {
      const hints = hintsOf(
        buildLimitSections(
          groceries,
          [
            makeLimit({ id: 'l1', category_id: 'c1', category_name: 'Milk' }),
            makeLimit({
              id: 'l2',
              category_id: 'c2',
              category_name: 'Bread',
              effective_to: '2026-12-01',
            }),
          ],
          'EUR'
        )
      );
      expect(hints.Groceries).toEqual({
        kind: 'categories',
        names: ['Bread', 'Milk'],
      });
      expect(hints.Milk).toBeNull();
      expect(hints.Fish).toBeNull();
    });

    it('gives no hint outside groups', () => {
      const hints = hintsOf(
        buildLimitSections(
          groceries,
          [
            makeLimit({
              id: 'l9',
              category_id: 'c9',
              category_name: 'Transport',
            }),
            makeLimit({ id: 'lx', category_id: 'cx', category_name: 'Gone' }),
          ],
          'EUR'
        )
      );
      expect(hints.Transport).toBeNull();
      expect(hints.Gone).toBeNull();
    });
  });
});
