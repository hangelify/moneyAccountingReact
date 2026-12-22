import { memberName } from '@/lib/memberName';
import type { HouseholdMember } from '@/types/households';

/** The member's name, or their email when they gave no name. */
export const memberLabel = (m: HouseholdMember): string =>
  memberName(m) || m.email;

/** The owner first, then everyone else by name. */
export function sortMembers(members: HouseholdMember[]): HouseholdMember[] {
  return [...members].sort((a, b) => {
    if (a.role !== b.role) return a.role === 'owner' ? -1 : 1;
    return memberLabel(a).localeCompare(memberLabel(b));
  });
}
