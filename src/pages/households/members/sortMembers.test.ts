import { describe, it, expect } from 'vitest';
import type { HouseholdMember } from '@/types/households';
import { sortMembers } from './sortMembers';

const m = (
  user_id: string,
  first_name: string,
  role: HouseholdMember['role'] = 'member'
): HouseholdMember => ({
  user_id,
  email: `${user_id}@x.y`,
  first_name,
  last_name: null,
  role,
  joined_at: '2026-01-01T00:00:00Z',
});

describe('sortMembers', () => {
  it('puts the owner first, then sorts by name', () => {
    const sorted = sortMembers([
      m('u-3', 'Zoe'),
      m('u-2', 'Anna'),
      m('u-1', 'Ivan', 'owner'),
    ]);
    expect(sorted.map((x) => x.user_id)).toEqual(['u-1', 'u-2', 'u-3']);
  });

  it('sorts a nameless member by email', () => {
    const sorted = sortMembers([m('b', 'Bob'), m('a', '')]);
    expect(sorted.map((x) => x.user_id)).toEqual(['a', 'b']);
  });
});
