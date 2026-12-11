import { describe, it, expect } from 'vitest';
import {
  loginSchema,
  registerSchema,
  firstNameSchema,
  householdSettingsSchema,
  categoryGroupSchema,
  categoryLimitSchema,
} from './validation-schemas';

const base = {
  email: 'a@b.co',
  password: 'correct-horse-battery',
  first_name: 'Ann',
};

describe('registerSchema', () => {
  it('accepts a password without uppercase or symbol', () => {
    expect(registerSchema.safeParse(base).success).toBe(true);
  });

  it('rejects a 7-character password', () => {
    expect(
      registerSchema.safeParse({ ...base, password: 'abcdefg' }).success
    ).toBe(false);
  });

  it('accepts 24 x ж (48 bytes)', () => {
    expect(
      registerSchema.safeParse({ ...base, password: 'ж'.repeat(24) }).success
    ).toBe(true);
  });

  it('accepts 36 x ж (72 bytes exactly)', () => {
    expect(
      registerSchema.safeParse({ ...base, password: 'ж'.repeat(36) }).success
    ).toBe(true);
  });

  it('rejects 37 x ж (74 bytes)', () => {
    expect(
      registerSchema.safeParse({ ...base, password: 'ж'.repeat(37) }).success
    ).toBe(false);
  });

  it('rejects a last_name of 256 characters', () => {
    expect(
      registerSchema.safeParse({ ...base, last_name: 'a'.repeat(256) }).success
    ).toBe(false);
  });

  it('accepts an undefined last_name', () => {
    expect(
      registerSchema.safeParse({ ...base, last_name: undefined }).success
    ).toBe(true);
  });
});

describe('firstNameSchema', () => {
  it('accepts a single character', () => {
    expect(firstNameSchema.safeParse('A').success).toBe(true);
  });

  it('rejects whitespace only', () => {
    expect(firstNameSchema.safeParse('   ').success).toBe(false);
  });

  it('rejects 256 characters', () => {
    expect(firstNameSchema.safeParse('a'.repeat(256)).success).toBe(false);
  });
});

describe('loginSchema', () => {
  it('accepts any non-empty password', () => {
    expect(
      loginSchema.safeParse({ email: 'a@b.co', password: 'abc' }).success
    ).toBe(true);
  });
});

describe('householdSettingsSchema', () => {
  it('rejects a blank name', () => {
    expect(
      householdSettingsSchema.safeParse({ name: '   ', currency: 'EUR' })
        .success
    ).toBe(false);
  });

  it('trims the name', () => {
    expect(
      householdSettingsSchema.parse({ name: ' Home ', currency: 'EUR' }).name
    ).toBe('Home');
  });
});

describe('categoryLimitSchema', () => {
  const parse = (
    amount: string,
    period_type = 'MONTHLY'
  ): ReturnType<typeof categoryLimitSchema.safeParse> =>
    categoryLimitSchema.safeParse({ amount, period_type });

  it.each([
    ['400', 400],
    ['12,5', 12.5],
    [' 99.99 ', 99.99],
    ['1000000000000', 1e12],
  ])('accepts %j as %d', (input, expected) => {
    const result = parse(input);
    expect(result.success && result.data.amount).toBe(expected);
  });

  it.each([
    ['', 'Enter an amount'],
    ['abc', 'Enter a number'],
    ['0', 'Amount must be greater than 0'],
    ['-5', 'Amount must be greater than 0'],
    ['12,555', 'At most 2 decimal places'],
    ['1000000000000.01', 'Amount is too large'],
  ])('rejects %j with %j', (input, message) => {
    const result = parse(input);
    expect(result.success).toBe(false);
    expect(result.error?.issues[0]?.path).toEqual(['amount']);
    expect(result.error?.issues[0]?.message).toBe(message);
  });

  it('rejects an unknown period', () => {
    expect(parse('10', 'WEEKLY').success).toBe(false);
  });
});

describe('email and password messages', () => {
  const firstMessage = (
    input: Record<string, string>,
    path: string
  ): string | undefined =>
    registerSchema
      .safeParse({ ...base, ...input })
      .error?.issues.find((i) => i.path[0] === path)?.message;

  it('reports a missing email as required, not as invalid', () => {
    expect(firstMessage({ email: '' }, 'email')).toBe('Email is required');
  });

  it('reports a malformed email as invalid', () => {
    expect(firstMessage({ email: 'not-an-email' }, 'email')).toBe(
      'Please enter a valid email address'
    );
  });

  it('reports the same email messages on login', () => {
    const msg = (email: string): string | undefined =>
      loginSchema.safeParse({ email, password: 'abc' }).error?.issues[0]
        ?.message;
    expect(msg('')).toBe('Email is required');
    expect(msg('a@')).toBe('Please enter a valid email address');
  });

  it('reports a password over 72 bytes with the byte limit message', () => {
    expect(firstMessage({ password: 'ж'.repeat(37) }, 'password')).toBe(
      'Password must be at most 72 bytes long'
    );
  });
});

describe('categoryGroupSchema', () => {
  const messages = (name: string): string[] =>
    categoryGroupSchema
      .safeParse({ name })
      .error?.issues.map((i) => i.message) ?? [];

  it('counts a group name in code points', () => {
    expect(messages('🍎'.repeat(40))).toEqual([]);
    expect(messages('🍎'.repeat(41))).toEqual([
      'Name must be at most 40 characters',
    ]);
  });

  it('trims a group name and requires one', () => {
    expect(categoryGroupSchema.parse({ name: '  Food ' })).toEqual({
      name: 'Food',
    });
    expect(messages('   ')).toEqual(['Name is required']);
  });
});
