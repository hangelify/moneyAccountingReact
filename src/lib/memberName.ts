import type { HouseholdMember } from '@/types/households';

/** "First Last", or just the first name when there is no last name. */
export const memberName = (m: HouseholdMember): string =>
  m.last_name ? `${m.first_name} ${m.last_name}` : m.first_name;
