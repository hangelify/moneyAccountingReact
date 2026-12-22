import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import MockAdapter from 'axios-mock-adapter';
import { apiClient } from '@/auth/apiClient';
import { ApiError } from '@/auth/apiError';
import { categoryGroupsApi } from './categoryGroups';

describe('categoryGroupsApi.list', () => {
  let mock: MockAdapter;

  beforeEach(() => {
    mock = new MockAdapter(apiClient);
  });
  afterEach(() => {
    mock.restore();
  });

  it('GETs /households/hh-1/category-groups and returns groups and ungrouped', async () => {
    const body = {
      groups: [
        {
          id: 'g1',
          name: 'Groceries',
          sort_order: 0,
          template_key: null,
          created_at: '2026-12-10T00:00:00Z',
          updated_at: '2026-12-10T00:00:00Z',
          categories: [{ id: 'c1', name: 'Bread' }],
        },
      ],
      ungrouped: [{ id: 'c2', name: 'Electronics' }],
    };
    mock.onGet('/households/hh-1/category-groups').reply(200, body);
    expect(await categoryGroupsApi.list('hh-1')).toEqual(body);
  });

  it('maps 403 responses to ApiError', async () => {
    mock
      .onGet('/households/hh-1/category-groups')
      .reply(403, { message: 'Forbidden' });
    await expect(categoryGroupsApi.list('hh-1')).rejects.toBeInstanceOf(
      ApiError
    );
  });
});

describe('categoryGroupsApi changes', () => {
  let mock: MockAdapter;
  const saved = {
    id: 'g1',
    name: 'Food',
    sort_order: 2,
    template_key: null,
    created_at: '2026-12-10T00:00:00Z',
    updated_at: '2026-12-11T00:00:00Z',
  };

  beforeEach(() => {
    mock = new MockAdapter(apiClient);
  });
  afterEach(() => {
    mock.restore();
  });

  it('create POSTs the name', async () => {
    mock
      .onPost('/households/hh-1/category-groups', { name: 'Food' })
      .reply(201, saved);
    expect(await categoryGroupsApi.create('hh-1', { name: 'Food' })).toEqual(
      saved
    );
  });

  it('update PUTs the sent fields', async () => {
    mock
      .onPut('/households/hh-1/category-groups/g1', { sort_order: 2 })
      .reply(200, saved);
    expect(
      await categoryGroupsApi.update('hh-1', 'g1', { sort_order: 2 })
    ).toEqual(saved);
  });

  it('remove DELETEs the group', async () => {
    mock.onDelete('/households/hh-1/category-groups/g1').reply(204);
    await categoryGroupsApi.remove('hh-1', 'g1');
    expect(mock.history.delete).toHaveLength(1);
  });

  it('assignCategories PUTs the categories', async () => {
    mock.onPut('/households/hh-1/category-groups/g1/categories').reply(200, {});
    await categoryGroupsApi.assignCategories('hh-1', 'g1', {
      category_ids: ['c1'],
    });
    expect(mock.history.put.map((r) => r.data as unknown)).toEqual([
      JSON.stringify({ category_ids: ['c1'] }),
    ]);
  });

  it('assignCategories PUTs the limits to replace', async () => {
    mock.onPut('/households/hh-1/category-groups/g1/categories').reply(200, {});
    const body = { category_ids: ['c1'], replace_limit_ids: ['l1', 'l2'] };
    await categoryGroupsApi.assignCategories('hh-1', 'g1', body);
    expect(mock.history.put.map((r) => r.data as unknown)).toEqual([
      JSON.stringify(body),
    ]);
  });

  it('removeCategory DELETEs the category from the group', async () => {
    mock
      .onDelete('/households/hh-1/category-groups/g1/categories/c1')
      .reply(204);
    await categoryGroupsApi.removeCategory('hh-1', 'g1', 'c1');
    expect(mock.history.delete).toHaveLength(1);
  });
});
