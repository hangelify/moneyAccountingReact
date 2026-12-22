import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import MockAdapter from 'axios-mock-adapter';
import { apiClient } from '@/auth/apiClient';
import { householdsApi } from './households';

describe('householdsApi.list', () => {
  let mock: MockAdapter;
  beforeEach(() => {
    mock = new MockAdapter(apiClient);
  });
  afterEach(() => {
    mock.restore();
  });

  it('keeps server order', async () => {
    mock.onGet('/households').reply(200, [
      {
        id: 'b',
        name: 'B',
        created_at: '2026-09-14T08:31:12.000Z',
        member_count: 1,
      },
      {
        id: 'a',
        name: 'Alpha',
        created_at: '2026-06-03T12:00:00.000Z',
        member_count: 3,
      },
    ]);
    const r = await householdsApi.list();
    expect(r.map((h) => h.id)).toEqual(['b', 'a']);
  });
});

describe('householdsApi.update', () => {
  let mock: MockAdapter;
  beforeEach(() => {
    mock = new MockAdapter(apiClient);
  });
  afterEach(() => {
    mock.restore();
  });

  it('PUTs the given fields and returns the household', async () => {
    const saved = {
      id: 'hh 1',
      name: 'Family',
      currency: 'MDL',
      created_at: '2026-06-03T12:00:00.000Z',
      member_count: 2,
    };
    mock.onPut('/households/hh%201').reply(200, saved);
    const h = await householdsApi.update('hh 1', { currency: 'MDL' });
    expect(JSON.parse(mock.history.put[0]?.data as string)).toEqual({
      currency: 'MDL',
    });
    expect(h).toEqual(saved);
  });
});

describe('householdsApi create, updateMine, remove', () => {
  let mock: MockAdapter;
  beforeEach(() => {
    mock = new MockAdapter(apiClient);
  });
  afterEach(() => {
    mock.restore();
  });

  it('create posts to /households', async () => {
    const created = { id: 'hh-9', name: 'New', currency: 'EUR' };
    mock.onPost('/households').reply(201, created);
    const h = await householdsApi.create({ name: 'New', currency: 'EUR' });
    expect(JSON.parse(mock.history.post[0]?.data as string)).toEqual({
      name: 'New',
      currency: 'EUR',
    });
    expect(h).toEqual(created);
  });

  it('updateMine puts to /households/hh-1/me with display_name null', async () => {
    mock.onPut('/households/hh-1/me').reply(200, { id: 'hh-1' });
    await householdsApi.updateMine('hh-1', { display_name: null });
    expect(JSON.parse(mock.history.put[0]?.data as string)).toEqual({
      display_name: null,
    });
  });

  it('remove deletes /households/hh-1 and returns the outcome', async () => {
    const body = {
      outcome: 'copied',
      transferred_to: null,
      copies: [{ user_id: 'u2', household_id: 'hh-9' }],
    };
    mock.onDelete('/households/hh-1').reply(200, body);
    expect(await householdsApi.remove('hh-1')).toEqual(body);
    expect(mock.history.delete).toHaveLength(1);
  });

  it('get GETs /households/:hid and returns members', async () => {
    const detail = {
      id: 'hh-1',
      members: [{ user_id: 'u2', first_name: 'Jane', last_name: 'Doe' }],
    };
    mock.onGet('/households/hh-1').reply(200, detail);
    expect(await householdsApi.get('hh-1')).toEqual(detail);
  });

  it('createInvite posts the email and returns the link', async () => {
    const body = {
      token: 't',
      invite_url: 'https://x/invite/t',
      expires_at: '2026-12-17T00:00:00Z',
    };
    mock.onPost('/households/hh-1/invites').reply(201, body);
    expect(await householdsApi.createInvite('hh-1', 'a@b.c')).toEqual(body);
    expect(JSON.parse(mock.history.post[0]?.data as string)).toEqual({
      email: 'a@b.c',
    });
  });

  it('listInvites returns rows', async () => {
    const rows = [
      {
        id: 'i-1',
        invitee_email: 'a@b.c',
        status: 'pending',
        expires_at: '2026-12-17T00:00:00Z',
        created_at: '2026-12-10T00:00:00Z',
      },
    ];
    mock.onGet('/households/hh-1/invites').reply(200, rows);
    expect(await householdsApi.listInvites('hh-1')).toEqual(rows);
  });

  it('revokeInvite deletes by id', async () => {
    mock.onDelete('/households/hh-1/invites/i-1').reply(204);
    await householdsApi.revokeInvite('hh-1', 'i-1');
    expect(mock.history.delete[0]?.url).toBe('/households/hh-1/invites/i-1');
  });

  it('acceptInvite posts the token', async () => {
    mock.onPost('/households/invites/accept').reply(204);
    await expect(householdsApi.acceptInvite('t')).resolves.toBeUndefined();
    expect(JSON.parse(mock.history.post[0]?.data as string)).toEqual({
      token: 't',
    });
  });

  it('removeMember deletes the member', async () => {
    mock.onDelete('/households/hh-1/members/u-2').reply(204);
    await householdsApi.removeMember('hh-1', 'u-2');
    expect(mock.history.delete[0]?.url).toBe('/households/hh-1/members/u-2');
  });
});
