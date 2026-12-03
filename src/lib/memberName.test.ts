import { describe, it, expect } from 'vitest';
import type { HouseholdMember } from '@/types/households';
import { memberName } from './memberName';

const m = (last_name?: string | null): HouseholdMember => ({
  user_id: 'u2',
  email: 'jane@example.com',
  first_name: 'Jane',
  ...(last_name !== undefined && { last_name }),
  role: 'member',
  joined_at: '2026-12-01T00:00:00.000Z',
});

describe('memberName', () => {
  it('joins first and last name', () => {
    expect(memberName(m('Doe'))).toBe('Jane Doe');
  });
  it.each([null, '', undefined])('first name only when last is %s', (last) => {
    expect(memberName(m(last))).toBe('Jane');
  });
});
