import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import MockAdapter from 'axios-mock-adapter';
import { apiClient } from '@/auth/apiClient';
import { ApiError } from '@/auth/apiError';
import type { CategoryLimit } from '@/types/categoryLimits';
import { makeGroupLimit } from '@/test/groupLimit';
import type { LimitReport } from '@/types/limitReport';
import { makeReportCategory, makeReportGroup } from '@/test/limitReport';
import { categoryLimitsApi } from './categoryLimits';

const limit = (overrides: Partial<CategoryLimit> = {}): CategoryLimit => ({
  id: 'l1',
  category_id: 'c1',
  category_name: 'Food',
  category_archived: false,
  period_type: 'MONTHLY',
  amount: 400,
  currency: 'EUR',
  effective_from: '2026-11-01',
  effective_to: null,
  ...overrides,
});

describe('categoryLimitsApi', () => {
  let mock: MockAdapter;

  beforeEach(() => {
    mock = new MockAdapter(apiClient);
  });
  afterEach(() => {
    mock.restore();
  });

  it('report GETs the period report with type and date', async () => {
    const report: LimitReport = {
      period_type: 'QUARTERLY',
      start: '2026-10-01',
      end: '2027-01-01',
      currency: 'EUR',
      categories: [],
      groups: [],
      total: {
        base_limit: 0,
        carried_in: 0,
        limit: 0,
        spent: 0,
        remaining: 0,
        percent: null,
      },
      other_spent: 0,
      unconverted: [],
    };
    mock.onGet('/households/hh-1/category-limits/report').reply(200, report);
    await expect(
      categoryLimitsApi.report('hh-1', {
        type: 'QUARTERLY',
        date: '2026-10-01',
      })
    ).resolves.toEqual(report);
    expect(mock.history.get[0]?.params).toEqual({
      period_type: 'QUARTERLY',
      date: '2026-10-01',
    });
  });

  it('list GETs the household limits', async () => {
    mock.onGet('/households/hh-1/category-limits').reply(200, [limit()]);
    await expect(categoryLimitsApi.list('hh-1')).resolves.toEqual([limit()]);
  });

  it('history GETs every version with include_history=true', async () => {
    mock
      .onGet('/households/hh-1/category-limits', {
        params: { include_history: true },
      })
      .reply(200, [limit()]);
    await expect(categoryLimitsApi.history('hh-1')).resolves.toEqual([limit()]);
  });

  it('create POSTs category, period and amount', async () => {
    mock.onPost('/households/hh-1/category-limits').reply(201, limit());
    const saved = await categoryLimitsApi.create('hh-1', {
      category_id: 'c1',
      period_type: 'MONTHLY',
      amount: 400,
    });
    expect(saved).toEqual(limit());
    expect(JSON.parse(String(mock.history.post[0]?.data))).toEqual({
      category_id: 'c1',
      period_type: 'MONTHLY',
      amount: 400,
    });
  });

  it('update PUTs period and amount to the category', async () => {
    const quarterly = limit({ period_type: 'QUARTERLY', amount: 1000 });
    mock.onPut('/households/hh-1/category-limits/c1').reply(200, quarterly);
    const saved = await categoryLimitsApi.update('hh-1', 'c1', {
      period_type: 'QUARTERLY',
      amount: 1000,
    });
    expect(saved).toEqual(quarterly);
    expect(JSON.parse(String(mock.history.put[0]?.data))).toEqual({
      period_type: 'QUARTERLY',
      amount: 1000,
    });
  });

  it('update sends replace_limit_ids', async () => {
    mock.onPut('/households/hh-1/category-limits/c1').reply(200, limit());
    await categoryLimitsApi.update('hh-1', 'c1', {
      period_type: 'MONTHLY',
      amount: 400,
      replace_limit_ids: ['l1', 'l2'],
    });
    expect(JSON.parse(String(mock.history.put[0]?.data))).toEqual({
      period_type: 'MONTHLY',
      amount: 400,
      replace_limit_ids: ['l1', 'l2'],
    });
  });

  it('remove DELETEs the category limit and returns its end date', async () => {
    const ending = limit({ effective_to: '2026-12-01' });
    mock.onDelete('/households/hh-1/category-limits/c1').reply(200, ending);
    await expect(categoryLimitsApi.remove('hh-1', 'c1')).resolves.toEqual(
      ending
    );
  });

  it('createGroup POSTs period and amount to the group', async () => {
    const created = makeGroupLimit();
    mock
      .onPost('/households/hh-1/category-limits/groups/g1')
      .reply(201, created);
    const saved = await categoryLimitsApi.createGroup('hh-1', 'g1', {
      period_type: 'MONTHLY',
      amount: 400,
    });
    expect(saved).toEqual(created);
    expect(JSON.parse(String(mock.history.post[0]?.data))).toEqual({
      period_type: 'MONTHLY',
      amount: 400,
    });
  });

  it('updateGroup PUTs period and amount to the group', async () => {
    const updated = { ...makeGroupLimit(), amount: 450 };
    mock
      .onPut('/households/hh-1/category-limits/groups/g1')
      .reply(200, updated);
    const saved = await categoryLimitsApi.updateGroup('hh-1', 'g1', {
      period_type: 'MONTHLY',
      amount: 450,
    });
    expect(saved).toEqual(updated);
    expect(JSON.parse(String(mock.history.put[0]?.data))).toEqual({
      period_type: 'MONTHLY',
      amount: 450,
    });
  });

  it('removeGroup DELETEs the group limit and returns its end date', async () => {
    const ending = { ...makeGroupLimit(), effective_to: '2026-12-01' };
    mock
      .onDelete('/households/hh-1/category-limits/groups/g1')
      .reply(200, ending);
    await expect(categoryLimitsApi.removeGroup('hh-1', 'g1')).resolves.toEqual(
      ending
    );
  });

  it('setCarryOver PUTs the mark and returns the next period category', async () => {
    const next = makeReportCategory({ limit: 90 });
    mock
      .onPut('/households/hh-1/category-limits/c1/carry-over')
      .reply(200, next);
    const body = {
      period_type: 'MONTHLY',
      period_start: '2026-10-01',
      carry_over: false,
    } as const;
    await expect(
      categoryLimitsApi.setCarryOver(
        'hh-1',
        { type: 'category', id: 'c1' },
        body
      )
    ).resolves.toEqual(next);
    expect(JSON.parse(String(mock.history.put[0]?.data))).toEqual(body);
  });

  it('setCarryOver PUTs a group to the groups endpoint', async () => {
    const next = makeReportGroup({ limit: 380 });
    mock
      .onPut('/households/hh-1/category-limits/groups/g1/carry-over')
      .reply(200, next);
    const body = {
      period_type: 'MONTHLY',
      period_start: '2026-10-01',
      carry_over: true,
    } as const;
    await expect(
      categoryLimitsApi.setCarryOver('hh-1', { type: 'group', id: 'g1' }, body)
    ).resolves.toEqual(next);
    expect(JSON.parse(String(mock.history.put[0]?.data))).toEqual(body);
  });

  it('rejects a conflict with ApiError 409', async () => {
    mock
      .onPost('/households/hh-1/category-limits')
      .reply(409, { message: 'Category already has a limit' });
    const error: unknown = await categoryLimitsApi
      .create('hh-1', { category_id: 'c1', period_type: 'MONTHLY', amount: 1 })
      .catch((e: unknown) => e);
    expect(error).toBeInstanceOf(ApiError);
    expect((error as ApiError).status).toBe(409);
  });
});
