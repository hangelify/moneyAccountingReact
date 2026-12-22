import { describe, it, expect } from 'vitest';
import { formatAmount, formatLongDate, formatSignedAmount } from './format';

describe('formatAmount', () => {
  it('formats a known currency with 2 decimals', () => {
    expect(formatAmount(5, 'EUR', 'en')).toContain('5.00');
    expect(formatAmount(5, 'EUR', 'en')).toContain('€');
  });

  it('falls back for null and invalid codes', () => {
    expect(formatAmount(1250.4, null, 'en')).toBe('1,250.40');
    expect(formatAmount(5, 'ABCD', 'en')).toBe('5.00 ABCD');
  });
});

describe('formatLongDate', () => {
  it('formats a date in long form regardless of time zone', () => {
    expect(formatLongDate('2026-12-01', 'en')).toBe('December 1, 2026');
  });
});

describe('formatSignedAmount', () => {
  it('adds a plus to positive amounts only', () => {
    expect(formatSignedAmount(20, 'EUR', 'en')).toBe('+€20.00');
    expect(formatSignedAmount(-10, 'EUR', 'en')).toBe('-€10.00');
    expect(formatSignedAmount(0, 'EUR', 'en')).toBe('€0.00');
  });
});
