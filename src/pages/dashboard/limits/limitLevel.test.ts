import { describe, expect, it } from 'vitest';

import type {
  LimitReportCategory,
  LimitReportFigures,
} from '@/types/limitReport';

import { barPercent, limitLevel, sortReportCategories } from './limitLevel';
import type { LimitLevel } from './limitLevel';

const fig = (over: Partial<LimitReportFigures> = {}): LimitReportFigures => ({
  limit: 100,
  spent: 0,
  remaining: 100,
  percent: 0,
  carried_in: 0,
  base_limit: 100,
  ...over,
});

const cases: [
  string,
  Partial<LimitReportFigures>,
  LimitLevel,
  number | null,
][] = [
  ['zero percent', { percent: 0 }, 'ok', 0],
  ['just below warning', { percent: 79.99 }, 'ok', 79.99],
  ['warning threshold', { percent: 80 }, 'warning', 80],
  ['exactly 100 percent', { percent: 100, remaining: 0 }, 'warning', 100],
  ['just over', { percent: 100.01, remaining: -0.01 }, 'over', 100],
  [
    'negative limit',
    { limit: -10, percent: null, remaining: -10 },
    'over',
    100,
  ],
  ['zero limit', { limit: 0, percent: null, remaining: 0 }, 'warning', 100],
  [
    'no limit',
    { limit: null, remaining: null, percent: null },
    'unknown',
    null,
  ],
  ['negative percent', { percent: -5, remaining: 105 }, 'ok', 0],
];

describe('limitLevel / barPercent', () => {
  it.each(cases)('%s', (_name, over, level, bar) => {
    expect(limitLevel(fig(over))).toBe(level);
    expect(barPercent(fig(over))).toBe(bar);
  });
});

const cat = (
  id: string,
  over: Partial<LimitReportFigures>
): LimitReportCategory => ({
  category_id: id,
  category_name: id,
  category_archived: false,
  limit_id: `l-${id}`,
  limit_amount: 100,
  limit_currency: 'USD',
  carry_over: true,
  carry_incomplete: false,
  unconverted_lines: 0,
  carries_to: null,
  carried_from: null,
  target: { type: 'category', id, name: id },
  ...fig(over),
});

describe('sortReportCategories', () => {
  it('puts over first, then percent descending, null last', () => {
    const input = [
      cat('A', { percent: 50 }),
      cat('B', { percent: 120, remaining: -20 }),
      cat('C', { limit: null, remaining: null, percent: null }),
      cat('D', { percent: 90 }),
      cat('E', { limit: -5, percent: null, remaining: -5 }),
    ];
    const sorted = sortReportCategories(input);
    expect(sorted.map((c) => c.category_id)).toEqual(['B', 'E', 'D', 'A', 'C']);
    expect(sorted).not.toBe(input);
    expect(input.map((c) => c.category_id)).toEqual(['A', 'B', 'C', 'D', 'E']);
  });

  it('keeps input order on ties', () => {
    const input = [
      cat('X', { percent: 10 }),
      cat('Y', { percent: 10 }),
      cat('Z', { percent: 10 }),
    ];
    expect(sortReportCategories(input).map((c) => c.category_id)).toEqual([
      'X',
      'Y',
      'Z',
    ]);
  });
});
