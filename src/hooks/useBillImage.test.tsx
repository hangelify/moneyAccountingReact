import type { ReactElement, ReactNode } from 'react';
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { renderHook, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import MockAdapter from 'axios-mock-adapter';
import { apiClient } from '@/auth/apiClient';
import { HouseholdTestProvider } from '@/test/household';
import { refocus, resetFocus } from '@/test/freshServer';
import { stubReceiptPhoto } from '@/test/receiptPhoto';
import { useBillImage, type BillImage } from './useBillImage';

describe('useBillImage', () => {
  let mock: MockAdapter;
  beforeEach(() => {
    mock = new MockAdapter(apiClient);
  });
  afterEach(() => {
    mock.restore();
    vi.unstubAllGlobals();
    resetFocus();
  });

  it('leaves the receipt photo alone on focus', async () => {
    const fetchMock = stubReceiptPhoto(mock);
    const result = renderImage('d1');
    await waitFor(() => expect(result.current.url).toBe('blob:receipt'));
    refocus();
    await new Promise((r) => setTimeout(r, 50));
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  function renderImage(id: string | undefined): { current: BillImage } {
    const qc = new QueryClient();
    const wrapper = ({ children }: { children: ReactNode }): ReactElement => (
      <QueryClientProvider client={qc}>
        <HouseholdTestProvider>{children}</HouseholdTestProvider>
      </QueryClientProvider>
    );
    return renderHook(() => useBillImage(id), { wrapper }).result;
  }

  it('gives the photo as an object URL', async () => {
    const fetchMock = stubReceiptPhoto(mock);
    const result = renderImage('d1');
    await waitFor(() => expect(result.current.url).toBe('blob:receipt'));
    expect(await result.current.blob?.text()).toBe('img');
    expect(result.current.isError).toBe(false);
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it('reports an error when the download is refused', async () => {
    stubReceiptPhoto(mock, 403);
    const result = renderImage('d1');
    await waitFor(() => expect(result.current.isError).toBe(true));
    expect(result.current.url).toBeNull();
    expect(result.current.blob).toBeNull();
  });

  it('asks nothing without an id', () => {
    stubReceiptPhoto(mock);
    const result = renderImage(undefined);
    expect(result.current.url).toBeNull();
    expect(mock.history.get).toHaveLength(0);
  });
});
