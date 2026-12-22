import { describe, it, expect } from 'vitest';
import type { CategoryLimit } from '@/types/categoryLimits';
import {
  defaultLimitType,
  parseLimitReportSearchParams,
  toLimitReportSearchParams,
} from './limitReportSearchParams';

const parse = (qs: string): ReturnType<typeof parseLimitReportSearchParams> =>
  parseLimitReportSearchParams(new URLSearchParams(qs));

const limitOf = (period_type: CategoryLimit['period_type']): CategoryLimit =>
  ({ period_type }) as CategoryLimit;

describe('parseLimitReportSearchParams', () => {
  it('treats an empty URL as absent values, not invalid', () => {
    expect(parse('')).toEqual({ type: null, date: null, invalid: false });
  });

  it('reads a valid type and date', () => {
    expect(parse('type=QUARTERLY&date=2026-10-01')).toEqual({
      type: 'QUARTERLY',
      date: '2026-10-01',
      invalid: false,
    });
  });

  it('flags an unknown type', () => {
    expect(parse('type=WEEKLY')).toEqual({
      type: null,
      date: null,
      invalid: true,
    });
  });

  it('flags an unparsable date', () => {
    expect(parse('date=2026-13-01')).toEqual({
      type: null,
      date: null,
      invalid: true,
    });
  });
});

describe('toLimitReportSearchParams', () => {
  it('writes type first, then date', () => {
    expect(
      toLimitReportSearchParams({
        type: 'YEARLY',
        date: '2026-01-01',
      }).toString()
    ).toBe('type=YEARLY&date=2026-01-01');
  });

  it('skips null values', () => {
    expect(
      toLimitReportSearchParams({ type: null, date: null }).toString()
    ).toBe('');
  });
});

describe('defaultLimitType', () => {
  it('falls back to MONTHLY without limits', () => {
    expect(defaultLimitType([])).toBe('MONTHLY');
  });

  it('picks the first period type present in canonical order', () => {
    expect(defaultLimitType([limitOf('YEARLY'), limitOf('QUARTERLY')])).toBe(
      'QUARTERLY'
    );
  });
});
