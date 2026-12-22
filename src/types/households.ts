import type { Currency } from '@/const/currency';

/** Response of POST/PUT /households. */
export interface HouseholdResponse {
  id: string;
  name: string;
  original_name: string;
  currency: Currency;
  created_at: string;
  member_count: number;
  role?: 'owner' | 'member';
  /** The deleted shared budget this one is a member's copy of (HAN-163). */
  copied_from?: string | null;
}

/** A member in GET /households/:hid. */
export interface HouseholdMember {
  user_id: string;
  email: string;
  first_name: string;
  last_name?: string | null;
  role: 'owner' | 'member';
  joined_at: string;
}

/** Response of GET /households/:hid. */
export interface HouseholdDetail extends HouseholdResponse {
  members: HouseholdMember[];
}

/** Response of DELETE /households/:hid: what happened to the other members. */
export interface DeleteHouseholdResponse {
  outcome: 'deleted' | 'transferred' | 'copied';
  transferred_to: string | null;
  copies: { user_id: string; household_id: string }[];
}

/** A row of GET /households. */
export interface Household extends HouseholdResponse {
  role: 'owner' | 'member';
  bill_count: number;
}

export interface CreateHouseholdRequest {
  name: string;
  currency: Currency;
}

export interface UpdateHouseholdRequest {
  name?: string;
  currency?: Currency;
}

export interface UpdateMyHouseholdRequest {
  display_name: string | null;
}

export type InviteStatus = 'pending' | 'accepted' | 'revoked' | 'expired';

/** A row of GET /households/:hid/invites (owner only). */
export interface Invite {
  id: string;
  invitee_email: string;
  status: InviteStatus;
  expires_at: string;
  created_at: string;
}

/** Response of POST /households/:hid/invites: the link is sent only here. */
export interface InviteCreated {
  token: string;
  invite_url: string;
  expires_at: string;
}
