import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import MockAdapter from 'axios-mock-adapter';
import { apiClient } from '@/auth/apiClient';
import { manualBatchApi } from './manualBatch';

describe('manualBatchApi.create', () => {
  let mock: MockAdapter;
  beforeEach(() => {
    mock = new MockAdapter(apiClient);
  });
  afterEach(() => {
    mock.restore();
  });

  const body = {
    client_batch_id: 'k1',
    rows: [{ bill_date: '2026-12-13', amount: 4.5, category_id: 'c1' }],
  };

  it('POSTs the body to /households/hh-1/bills/manual-batch and returns 201 with data', async () => {
    mock.onPost('/households/hh-1/bills/manual-batch').reply((config) => {
      expect(JSON.parse(config.data as string)).toEqual(body);
      return [201, { client_batch_id: 'k1', bills: [] }];
    });
    const res = await manualBatchApi.create('hh-1', body);
    expect(res).toEqual({
      status: 201,
      data: { client_batch_id: 'k1', bills: [] },
    });
  });

  it('returns status 200 for a replayed key', async () => {
    mock
      .onPost('/households/hh-1/bills/manual-batch')
      .reply(200, { client_batch_id: 'k1', bills: [] });
    const res = await manualBatchApi.create('hh-1', body);
    expect(res.status).toBe(200);
  });
});
