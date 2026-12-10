import { apiClient } from '@/auth/apiClient';
import { HOUSEHOLDS_ENDPOINTS, householdPath } from '@/const/households';
import type {
  CreateHouseholdRequest,
  DeleteHouseholdResponse,
  Household,
  HouseholdDetail,
  HouseholdResponse,
  Invite,
  InviteCreated,
  UpdateHouseholdRequest,
  UpdateMyHouseholdRequest,
} from '@/types/households';

export const householdsApi = {
  list: async (): Promise<Household[]> => {
    const { data } = await apiClient.get<Household[]>(
      HOUSEHOLDS_ENDPOINTS.LIST
    );
    return data;
  },
  create: async (body: CreateHouseholdRequest): Promise<HouseholdResponse> => {
    const { data } = await apiClient.post<HouseholdResponse>(
      HOUSEHOLDS_ENDPOINTS.LIST,
      body
    );
    return data;
  },
  update: async (
    hid: string,
    body: UpdateHouseholdRequest
  ): Promise<HouseholdResponse> => {
    const { data } = await apiClient.put<HouseholdResponse>(
      householdPath(hid),
      body
    );
    return data;
  },
  updateMine: async (
    hid: string,
    body: UpdateMyHouseholdRequest
  ): Promise<HouseholdResponse> => {
    const { data } = await apiClient.put<HouseholdResponse>(
      householdPath(hid, '/me'),
      body
    );
    return data;
  },
  get: async (hid: string): Promise<HouseholdDetail> => {
    const { data } = await apiClient.get<HouseholdDetail>(householdPath(hid));
    return data;
  },
  remove: async (hid: string): Promise<DeleteHouseholdResponse> => {
    const { data } = await apiClient.delete<DeleteHouseholdResponse>(
      householdPath(hid)
    );
    return data;
  },
  createInvite: async (hid: string, email: string): Promise<InviteCreated> => {
    const { data } = await apiClient.post<InviteCreated>(
      householdPath(hid, '/invites'),
      { email }
    );
    return data;
  },
  listInvites: async (hid: string): Promise<Invite[]> => {
    const { data } = await apiClient.get<Invite[]>(
      householdPath(hid, '/invites')
    );
    return data;
  },
  revokeInvite: async (hid: string, id: string): Promise<void> => {
    await apiClient.delete(
      householdPath(hid, `/invites/${encodeURIComponent(id)}`)
    );
  },
  acceptInvite: async (token: string): Promise<void> => {
    await apiClient.post(HOUSEHOLDS_ENDPOINTS.ACCEPT_INVITE, { token });
  },
  removeMember: async (hid: string, uid: string): Promise<void> => {
    await apiClient.delete(
      householdPath(hid, `/members/${encodeURIComponent(uid)}`)
    );
  },
};
