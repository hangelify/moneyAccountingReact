import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import MockAdapter from 'axios-mock-adapter';
import type { ReactElement } from 'react';
import { apiClient } from '@/auth/apiClient';
import type { HouseholdContextValue } from '@/contexts/HouseholdContext';
import { freshQueryClient, refocus, resetFocus } from '@/test/freshServer';
import {
  HouseholdTestProvider,
  makeHouseholdValue,
  TEST_HOUSEHOLDS,
} from '@/test/household';
import type { BankImport } from '@/types/bankImports';
import { BankImportPage } from './BankImportPage';

const URL_1 = '/households/hh-1/bank-imports/i1';
const URL_2 = '/households/hh-2/bank-imports/i1';
const COMING_SOON =
  'Reviewing the operations and turning them into bills is coming soon.';
const NOT_FOUND = "This import isn't in the current budget.";
const INACCESSIBLE = "This import is in a budget you can't access.";

const pending: BankImport = {
  id: 'i1',
  bank: 'maib',
  status: 'pending',
  created_at: '2026-12-30T10:00:00Z',
  total: 42,
  counts: {
    new: 30,
    created: 0,
    linked: 0,
    already_imported: 8,
    skipped: 4,
    skipped_by_user: 0,
  },
};

function renderPage(
  value: HouseholdContextValue = makeHouseholdValue(),
  url = '/bank-imports/i1'
): (next: HouseholdContextValue) => void {
  const client = freshQueryClient();
  const tree = (v: HouseholdContextValue): ReactElement => (
    <QueryClientProvider client={client}>
      <HouseholdTestProvider value={v}>
        <MemoryRouter initialEntries={[url]}>
          <Routes>
            <Route path="/bank-imports/:id" element={<BankImportPage />} />
          </Routes>
        </MemoryRouter>
      </HouseholdTestProvider>
    </QueryClientProvider>
  );
  const { rerender } = render(tree(value));
  return (next) => rerender(tree(next));
}

/** The value next to a label of the summary. */
const valueOf = (label: string): string | null | undefined =>
  screen.getByText(label, { selector: 'dt' }).nextElementSibling?.textContent;

describe('BankImportPage', () => {
  let mock: MockAdapter;
  beforeEach(() => {
    mock = new MockAdapter(apiClient);
  });
  afterEach(() => {
    mock.restore();
    resetFocus();
  });

  it('sums up an import that waits for review', async () => {
    mock.onGet(URL_1).reply(200, pending);
    renderPage();
    expect(await screen.findByText(COMING_SOON)).toBeInTheDocument();
    expect(
      screen.getByRole('heading', { name: 'Bank statement' })
    ).toBeInTheDocument();
    expect(valueOf('Bank')).toBe('maib');
    expect(valueOf('Status')).toBe('Waiting for review');
    expect(valueOf('Uploaded')).toBe('December 30, 2026');
    expect(valueOf('Operations')).toBe('42');
    expect(valueOf('New')).toBe('30');
    expect(valueOf('Imported before')).toBe('8');
    expect(valueOf('Not expenses')).toBe('4');
    // Zero counts are left out.
    expect(screen.queryByText('Bills created')).toBeNull();
    expect(
      screen.queryByRole('button', { name: /confirm|cancel/i })
    ).toBeNull();
  });

  it.each([
    ['processing', 'Being read'],
    ['confirmed', 'Imported'],
    ['cancelled', 'Cancelled'],
    ['failed', 'Not read'],
  ] as const)('shows a %s import as "%s"', async (status, label) => {
    mock.onGet(URL_1).reply(200, { ...pending, status });
    renderPage();
    expect(await screen.findByText(label)).toBeInTheDocument();
    expect(screen.queryByText(COMING_SOON)).toBeNull();
  });

  it('names a bank nobody recognized', async () => {
    mock.onGet(URL_1).reply(200, { ...pending, status: 'failed', bank: null });
    renderPage();
    expect(await screen.findByText('Unknown bank')).toBeInTheDocument();
  });

  it('an import missing from the budget leads back to the bills', async () => {
    mock.onGet(URL_1).reply(404);
    renderPage();
    expect(await screen.findByText(NOT_FOUND)).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Go to bills' })).toHaveAttribute(
      'href',
      '/bills'
    );
  });

  it('a failed load can be tried again', async () => {
    mock.onGet(URL_1).replyOnce(500);
    mock.onGet(URL_1).reply(200, pending);
    renderPage();
    expect(
      await screen.findByText("Couldn't load the import.")
    ).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Try again' }));
    expect(await screen.findByText('maib')).toBeInTheDocument();
  });

  it('shows what other members changed on return to the tab', async () => {
    mock.onGet(URL_1).replyOnce(200, pending);
    mock.onGet(URL_1).reply(200, { ...pending, status: 'confirmed' });
    renderPage();
    await screen.findByText('Waiting for review');
    refocus();
    expect(await screen.findByText('Imported')).toBeInTheDocument();
  });

  it('keeps the summary when a background refresh fails', async () => {
    mock.onGet(URL_1).replyOnce(200, pending);
    mock.onGet(URL_1).reply(500);
    renderPage();
    await screen.findByText('maib');
    refocus();
    await waitFor(() => expect(mock.history.get).toHaveLength(2));
    expect(screen.getByText('maib')).toBeInTheDocument();
    expect(screen.queryByRole('alert')).toBeNull();
  });

  it('switches to the budget of the link', async () => {
    const value = makeHouseholdValue();
    renderPage(value, '/bank-imports/i1?hid=hh-2');
    await waitFor(() =>
      expect(value.setActiveHouseholdId).toHaveBeenCalledWith('hh-2')
    );
    // Nothing is read from the old budget.
    expect(mock.history.get).toEqual([]);
  });

  it('says so when the budget of the link is not accessible', async () => {
    const value = makeHouseholdValue();
    renderPage(value, '/bank-imports/i1?hid=hh-gone');
    expect(await screen.findByText(INACCESSIBLE)).toBeInTheDocument();
    expect(value.refetch).toHaveBeenCalledTimes(1);
    expect(screen.getByRole('link', { name: 'Go to bills' })).toHaveAttribute(
      'href',
      '/bills'
    );
  });

  it('says so when the budget is switched', async () => {
    mock.onGet(URL_1).reply(200, pending);
    mock.onGet(URL_2).reply(404);
    const rerender = renderPage();
    await screen.findByText('maib');
    rerender(
      makeHouseholdValue({ activeHousehold: TEST_HOUSEHOLDS[1] ?? null })
    );
    expect(await screen.findByText(NOT_FOUND)).toBeInTheDocument();
    expect(screen.queryByText('maib')).toBeNull();
  });

  it('does not load forever without a budget', () => {
    renderPage(
      makeHouseholdValue({
        status: 'empty',
        households: [],
        activeHousehold: null,
      }),
      '/bank-imports/i1?hid=hh-1'
    );
    expect(screen.getByText(INACCESSIBLE)).toBeInTheDocument();
  });

  it('retries the budgets when they did not load', async () => {
    const refetch = vi.fn().mockResolvedValue(undefined);
    renderPage(
      makeHouseholdValue({
        status: 'error',
        households: [],
        activeHousehold: null,
        refetch,
      })
    );
    expect(screen.getByText("Couldn't load the import.")).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Try again' }));
    expect(refetch).toHaveBeenCalledTimes(1);
  });
});
