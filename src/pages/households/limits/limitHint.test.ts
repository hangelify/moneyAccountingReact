import { describe, it, expect } from 'vitest';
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

  it('lists months left without a limit when a monthly limit becomes quarterly', () => {
    expect(limitHint('QUARTERLY', makeLimit(), TODAY)).toEqual({
      start: '2026-10-01',
      lostPeriods: { type: 'MONTHLY', starts: ['2026-10-01', '2026-11-01'] },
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

  it('warns for an ending limit too, since the server rewrites it', () => {
    const ending = makeLimit({ effective_to: '2026-12-01' });
    expect(limitHint('QUARTERLY', ending, TODAY).lostPeriods).toEqual({
      type: 'MONTHLY',
      starts: ['2026-10-01', '2026-11-01'],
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
