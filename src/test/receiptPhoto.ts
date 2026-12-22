import { vi, type Mock } from 'vitest';
import type MockAdapter from 'axios-mock-adapter';

export const PHOTO_URL = 'http://s3.test/receipt.jpg?X-Amz-Signature=abc';

// A draft's photo as the server gives it: a short-lived link, then the file
// from the storage. Run vi.unstubAllGlobals() in afterEach.
export function stubReceiptPhoto(
  mock: MockAdapter,
  status = 200
): Mock<typeof fetch> {
  mock
    .onGet(/\/bills\/drafts\/[^/]+\/image$/)
    .reply(200, { url: PHOTO_URL, expires_in: 300 });
  const fetchMock = vi.fn<typeof fetch>(() =>
    Promise.resolve(new Response('img', { status }))
  );
  vi.stubGlobal('fetch', fetchMock);
  // jsdom has no object URLs.
  Object.assign(URL, {
    createObjectURL: () => 'blob:receipt',
    revokeObjectURL: () => undefined,
  });
  return fetchMock;
}
