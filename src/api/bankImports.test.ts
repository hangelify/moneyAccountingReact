import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import MockAdapter from 'axios-mock-adapter';
import { apiClient } from '@/auth/apiClient';
import { tokenStorage } from '@/auth/tokenStorage';
import { bankImportsApi } from './bankImports';

const UPLOAD = '/households/hh-1/bank-imports';
const file = new File(['%PDF'], 'june.pdf', { type: 'application/pdf' });

/** The body of upload number `index`, checked to be a form. */
function sentForm(mock: MockAdapter, index: number): FormData {
  const data: unknown = mock.history.post.filter((r) => r.url === UPLOAD)[index]
    ?.data;
  if (!(data instanceof FormData)) throw new Error('not a FormData');
  return data;
}

describe('bankImportsApi', () => {
  let mock: MockAdapter;
  beforeEach(() => {
    mock = new MockAdapter(apiClient);
  });
  afterEach(() => {
    tokenStorage.clear({ broadcast: false });
    mock.restore();
  });

  it('uploads only the file, as a form, with a long timeout', async () => {
    mock.onPost(UPLOAD).reply(201, { id: 'i1', status: 'pending' });
    const { signal } = new AbortController();

    await expect(
      bankImportsApi.upload('hh-1', file, { signal })
    ).resolves.toMatchObject({ id: 'i1' });

    const form = sentForm(mock, 0);
    expect([...form.keys()]).toEqual(['file']);
    expect(form.get('file')).toMatchObject({ name: 'june.pdf' });
    const [request] = mock.history.post;
    expect(request?.timeout).toBe(120_000);
    expect(request?.signal).toBe(signal);
    // With the instance's JSON type axios would turn the form into JSON.
    expect(request?.headers?.['Content-Type']).not.toBe('application/json');
  });

  it('replays the file after a token refresh', async () => {
    mock.onPost(UPLOAD).replyOnce(401);
    mock.onPost('/auth/refresh').reply(200, {
      access_token: 'tok-2',
      expires_in: 900,
      token_type: 'Bearer',
    });
    mock.onPost(UPLOAD).reply(201, { id: 'i1' });

    await expect(bankImportsApi.upload('hh-1', file)).resolves.toMatchObject({
      id: 'i1',
    });

    const replayed = sentForm(mock, 1);
    expect([...replayed.keys()]).toEqual(['file']);
    expect(replayed.get('file')).toMatchObject({ name: 'june.pdf' });
  });

  it('reads one import', async () => {
    mock.onGet(`${UPLOAD}/i1`).reply(200, { id: 'i1', total: 42 });
    await expect(bankImportsApi.get('hh-1', 'i1')).resolves.toEqual({
      id: 'i1',
      total: 42,
    });
  });
});
