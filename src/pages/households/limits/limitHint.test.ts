import { describe, it, expect } from 'vitest';
import { limitHint } from './limitHint';
import { makeLimit } from './testLimits';

const TODAY = '2026-11-18';

describe('limitHint', () => {
  it('starts a new monthly limit this month', () => {
    expect(limitHint('MONTHLY', null, TODAY)).toEqual({
      start: '2026-11-01',
      lostPeriods: null,
    });
  });

  it('lists months left without a limit when a monthly limit becomes quarterly', () => {
    expect(limitHint('QUARTERLY', makeLimit(), TODAY)).toEqual({
      start: '2026-10-01',
      lostPeriods: { type: 'MONTHLY', starts: ['2026-10-01', '2026-11-01'] },
    });
  });

  it('loses nothing when a quarterly limit becomes monthly', () => {
    const quarterly = makeLimit({ period_type: 'QUARTERLY' });
    expect(limitHint('MONTHLY', quarterly, TODAY)).toEqual({
      start: '2026-11-01',
      lostPeriods: null,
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
});
