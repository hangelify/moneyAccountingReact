import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import MockAdapter from 'axios-mock-adapter';
import { apiClient } from '@/auth/apiClient';
import { ApiError } from '@/auth/apiError';
import { categoriesApi, subCategoriesApi } from './categories';

describe('subCategoriesApi.list', () => {
  let mock: MockAdapter;

  beforeEach(() => {
    mock = new MockAdapter(apiClient);
  });
  afterEach(() => {
    mock.restore();
  });

  it('GETs /households/hh-1/sub-categories and returns the array', async () => {
    mock.onGet('/households/hh-1/sub-categories').reply(200, [
      {
        id: 'a',
        name: 'milk',
        category_id: 'c1',
        category_name: 'Dairy',
        created_at: '2026-01-01T00:00:00Z',
        updated_at: '2026-01-01T00:00:00Z',
      },
    ]);

    const result = await subCategoriesApi.list('hh-1');

    expect(result).toHaveLength(1);
    expect(result[0]!.name).toBe('milk');
    expect(result[0]!.category_name).toBe('Dairy');
  });

  it('maps 401 responses to ApiError', async () => {
    mock
      .onGet('/households/hh-1/sub-categories')
      .reply(401, { message: 'Unauthorized' });
    await expect(subCategoriesApi.list('hh-1')).rejects.toBeInstanceOf(
      ApiError
    );
  });
});

describe('categoriesApi.list', () => {
  let mock: MockAdapter;

  beforeEach(() => {
    mock = new MockAdapter(apiClient);
  });
  afterEach(() => {
    mock.restore();
  });

  it('GETs /households/hh-1/categories and returns the array', async () => {
    mock.onGet('/households/hh-1/categories').reply(200, [
      {
        id: 'c1',
        name: 'Dairy',
        created_at: '2026-01-01T00:00:00Z',
        updated_at: '2026-01-01T00:00:00Z',
      },
    ]);

    const result = await categoriesApi.list('hh-1');

    expect(result).toHaveLength(1);
    expect(result[0]!.name).toBe('Dairy');
  });
});

describe('categoriesApi.recent', () => {
  let mock: MockAdapter;
  beforeEach(() => {
    mock = new MockAdapter(apiClient);
  });
  afterEach(() => {
    mock.restore();
  });

  it('GETs /households/hh-1/categories/recent with limit=10', async () => {
    const recent = [
      {
        category: { id: 'c1', name: 'Food' },
        sub_category: null,
        last_used_at: '2026-12-12',
      },
    ];
    mock.onGet('/households/hh-1/categories/recent').reply((config) => {
      expect(config.params).toEqual({ limit: 10 });
      return [200, recent];
    });
    await expect(categoriesApi.recent('hh-1')).resolves.toEqual(recent);
  });
});
