import { describe, it, expect } from 'vitest';
import type { CategoryLimit } from '@/types/categoryLimits';
import { limitHint } from './limitHint';
import { makeLimit } from './testLimits';

const TODAY = '2026-11-18';

describe('limitHint', () => {
  it('starts a new monthly limit this month', () => {
    expect(limitHint('MONTHLY', null, TODAY)).toEqual({
      start: '2026-11-01',
      lostPeriods: null,
      carry: null,
    });
  });

  it('loses nothing when a quarterly limit becomes monthly', () => {
    const quarterly = makeLimit({ period_type: 'QUARTERLY' });
    expect(limitHint('MONTHLY', quarterly, TODAY)).toEqual({
      start: '2026-11-01',
      lostPeriods: null,
      carry: null,
    });
  });

  it('loses nothing for the same period type', () => {
    expect(limitHint('MONTHLY', makeLimit(), TODAY).lostPeriods).toBeNull();
  });

  describe('lost periods', () => {
    const DECEMBER = '2026-12-17';
    const months = (from: number, to: number): string[] =>
      Array.from(
        { length: to - from + 1 },
        (_, i) => `2026-${String(from + i).padStart(2, '0')}-01`
      );
    const since = (
      effective_from: string,
      rest: Partial<CategoryLimit> = {}
    ): CategoryLimit => makeLimit({ effective_from, ...rest });

    it.each(['QUARTERLY', 'YEARLY'] as const)(
      'none when the limit started this month and becomes %s',
      (type) => {
        const { lostPeriods } = limitHint(type, since('2026-12-01'), DECEMBER);
        expect(lostPeriods).toBeNull();
      }
    );

    it('are the past months the limit was in force, without this one', () => {
      const { lostPeriods } = limitHint(
        'YEARLY',
        since('2026-01-01'),
        DECEMBER
      );
      expect(lostPeriods).toEqual({ type: 'MONTHLY', runs: [months(1, 11)] });
    });

    it('include the months of a past version', () => {
      const past = since('2026-01-01', { effective_to: '2026-12-01' });
      const { lostPeriods } = limitHint(
        'YEARLY',
        since('2026-12-01'),
        DECEMBER,
        [past]
      );
      expect(lostPeriods).toEqual({ type: 'MONTHLY', runs: [months(1, 11)] });
    });

    it('skip the months between two versions', () => {
      const past = since('2026-01-01', { effective_to: '2026-04-01' });
      const { lostPeriods } = limitHint(
        'YEARLY',
        since('2026-07-01'),
        DECEMBER,
        [past]
      );
      expect(lostPeriods).toEqual({
        type: 'MONTHLY',
        runs: [months(1, 3), months(7, 11)],
      });
    });

    it('skip the time of a past version of another type', () => {
      const past = since('2026-01-01', {
        period_type: 'QUARTERLY',
        effective_to: '2026-07-01',
      });
      const { lostPeriods } = limitHint(
        'YEARLY',
        since('2026-07-01'),
        DECEMBER,
        [past]
      );
      expect(lostPeriods).toEqual({ type: 'MONTHLY', runs: [months(7, 11)] });
    });

    it('are quarters for a quarterly limit', () => {
      const quarterly = since('2026-04-01', { period_type: 'QUARTERLY' });
      const { lostPeriods } = limitHint('YEARLY', quarterly, DECEMBER);
      expect(lostPeriods).toEqual({
        type: 'QUARTERLY',
        runs: [['2026-04-01', '2026-07-01']],
      });
    });

    it('count an ending limit too, since the server rewrites it', () => {
      const ending = since('2026-01-01', { effective_to: '2027-01-01' });
      const { lostPeriods } = limitHint('YEARLY', ending, DECEMBER);
      expect(lostPeriods).toEqual({ type: 'MONTHLY', runs: [months(1, 11)] });
    });

    it('none for the same type, whatever the past', () => {
      const past = since('2026-01-01', { effective_to: '2026-12-01' });
      const { lostPeriods } = limitHint(
        'MONTHLY',
        since('2026-12-01'),
        DECEMBER,
        [past]
      );
      expect(lostPeriods).toBeNull();
    });
  });

  describe('carry', () => {
    const old = makeLimit({ effective_from: '2026-01-01' });

    it('monthly to quarterly carries September into Q4', () => {
      expect(limitHint('QUARTERLY', old, TODAY).carry).toEqual({
        kind: 'seam',
        from: { type: 'MONTHLY', start: '2026-09-01' },
      });
    });

    it('monthly to yearly carries December of last year', () => {
      const monthly = makeLimit({ effective_from: '2025-06-01' });
      expect(limitHint('YEARLY', monthly, TODAY).carry).toEqual({
        kind: 'seam',
        from: { type: 'MONTHLY', start: '2025-12-01' },
      });
    });

    const quarterly = makeLimit({
      period_type: 'QUARTERLY',
      effective_from: '2026-07-01',
    });

    it('quarterly to monthly mid-quarter breaks the chain', () => {
      expect(limitHint('MONTHLY', quarterly, TODAY).carry).toEqual({
        kind: 'break',
      });
    });

    it('quarterly to monthly on the first day of a quarter carries the quarter', () => {
      expect(limitHint('MONTHLY', quarterly, '2027-01-01').carry).toEqual({
        kind: 'seam',
        from: { type: 'QUARTERLY', start: '2026-10-01' },
      });
    });

    it('says nothing when the limit started after the seam', () => {
      expect(limitHint('QUARTERLY', makeLimit(), TODAY).carry).toBeNull();
    });

    it('says nothing for the same period type', () => {
      expect(limitHint('MONTHLY', old, TODAY).carry).toBeNull();
    });
  });
});
