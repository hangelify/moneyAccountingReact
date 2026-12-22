import '@/i18n';
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { act, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useEffect } from 'react';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';
import MockAdapter from 'axios-mock-adapter';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { ReactElement, ReactNode } from 'react';
import { apiClient } from '@/auth/apiClient';
import { NewBillReview } from './NewBillReview';
import { useBillDraftStore } from '@/stores/billDraftStore';
import { Toaster } from '@/components/ui/toaster';
import { HouseholdTestProvider, makeHouseholdValue } from '@/test/household';
import { buildConfirmPayload } from './buildConfirmPayload';
import { todayIso } from '@/lib/isoDate';
import type { ParsedBillItem, PossibleDuplicate } from '@/types/bills';
import type { HouseholdContextValue } from '@/contexts/HouseholdContext';

function LocationProbe(): null {
  const loc = useLocation();
  useEffect(() => {
    document.body.dataset.pathname = loc.pathname;
  }, [loc.pathname]);
  return null;
}

const CAT = { id: 's1', name: 'Dairy', category_name: 'Food' };

function seedDraft(
  opts: {
    hid?: string;
    mode?: 'confirm' | 'create';
    items?: ParsedBillItem[];
    possible_duplicates?: PossibleDuplicate[];
  } = {}
): void {
  const file = new File(['x'], 'r.jpg', { type: 'image/jpeg' });
  Object.defineProperty(file, 'size', { value: 1024 });
  useBillDraftStore.getState().setDraft({
    file,
    parsed: {
      draft_id: 'd1',
      market_name: 'Lidl',
      bill_date: '2026-05-07',
      currency: 'EUR',
      total_amount: 10,
      items: opts.items ?? [],
      ...(opts.possible_duplicates
        ? { possible_duplicates: opts.possible_duplicates }
        : {}),
    },
    hid: opts.hid ?? 'hh-1',
    mode: opts.mode ?? 'confirm',
  });
}

const client = new QueryClient({
  defaultOptions: { queries: { retry: false } },
});
const household = makeHouseholdValue();

function Providers({ children }: { children: ReactNode }): ReactElement {
  return (
    <QueryClientProvider client={client}>
      <HouseholdTestProvider value={household}>
        {children}
        <Toaster />
      </HouseholdTestProvider>
    </QueryClientProvider>
  );
}

describe('NewBillReview', () => {
  let mock: MockAdapter;

  beforeEach(() => {
    mock = new MockAdapter(apiClient);
    mock.onGet('/households/hh-1/sub-categories').reply(200, []);
    Object.defineProperty(URL, 'createObjectURL', {
      value: vi.fn(() => 'blob:fake'),
      configurable: true,
    });
    Object.defineProperty(URL, 'revokeObjectURL', {
      value: vi.fn(),
      configurable: true,
    });
    useBillDraftStore.getState().clear();
  });

  afterEach(() => {
    mock.restore();
  });

  it('redirects to / when the store has no draft', async () => {
    render(
      <Providers>
        <MemoryRouter initialEntries={['/bills/review']}>
          <Routes>
            <Route path="/" element={<LocationProbe />} />
            <Route path="/bills/review" element={<NewBillReview />} />
          </Routes>
        </MemoryRouter>
      </Providers>
    );
    await waitFor(() => {
      expect(document.body.dataset.pathname).toBe('/');
    });
  });

  describe('a draft without a household', () => {
    function renderWith(value: HouseholdContextValue): void {
      render(
        <QueryClientProvider client={client}>
          <HouseholdTestProvider value={value}>
            <MemoryRouter initialEntries={['/bills/review']}>
              <Routes>
                <Route path="/" element={<LocationProbe />} />
                <Route path="/bills/review" element={<NewBillReview />} />
              </Routes>
            </MemoryRouter>
          </HouseholdTestProvider>
        </QueryClientProvider>
      );
    }

    beforeEach(() => {
      // An earlier redirect test leaves '/' behind.
      document.body.removeAttribute('data-pathname');
      seedDraft();
      useBillDraftStore.setState({ hid: null });
    });

    it('redirects to / when a household is active', async () => {
      renderWith(household);
      await waitFor(() => {
        expect(document.body.dataset.pathname).toBe('/');
      });
      expect(screen.queryByText(/This draft belongs to/)).toBeNull();
    });

    it('redirects to / when no household is active', async () => {
      renderWith(makeHouseholdValue({ activeHousehold: null }));
      await waitFor(() => {
        expect(document.body.dataset.pathname).toBe('/');
      });
      expect(screen.queryByText(/This draft belongs to/)).toBeNull();
    });
  });

  it('renders photo + editable fields when draft exists', () => {
    seedDraft();
    render(
      <Providers>
        <MemoryRouter initialEntries={['/bills/review']}>
          <Routes>
            <Route path="/bills/review" element={<NewBillReview />} />
          </Routes>
        </MemoryRouter>
      </Providers>
    );
    expect(screen.getByDisplayValue('Lidl')).toBeInTheDocument();
    expect(screen.getByDisplayValue('2026-05-07')).toBeInTheDocument();
    expect(screen.getByRole('img')).toBeInTheDocument();
  });

  it('Cancel opens a confirm dialog when fields are edited', async () => {
    seedDraft();
    render(
      <Providers>
        <MemoryRouter initialEntries={['/bills/review']}>
          <Routes>
            <Route path="/dashboard" element={<LocationProbe />} />
            <Route path="/bills/review" element={<NewBillReview />} />
          </Routes>
        </MemoryRouter>
      </Providers>
    );
    const marketInput = screen.getByDisplayValue('Lidl');
    await userEvent.clear(marketInput);
    await userEvent.type(marketInput, 'Rewe');

    await userEvent.click(screen.getByRole('button', { name: /cancel/i }));
    expect(await screen.findByText(/discard this bill\?/i)).toBeInTheDocument();
  });

  it('Add item appends an empty row to the items table', async () => {
    seedDraft();
    render(
      <Providers>
        <MemoryRouter initialEntries={['/bills/review']}>
          <Routes>
            <Route path="/bills/review" element={<NewBillReview />} />
          </Routes>
        </MemoryRouter>
      </Providers>
    );

    expect(document.querySelector('[data-row-name="0"]')).toBeNull();
    await userEvent.click(screen.getByRole('button', { name: /add item/i }));
    await waitFor(() => {
      expect(document.querySelector('[data-row-name="0"]')).not.toBeNull();
    });
  });

  it('add → edit → delete loop shows + clears the totals banner', async () => {
    seedDraft();
    render(
      <Providers>
        <MemoryRouter initialEntries={['/bills/review']}>
          <Routes>
            <Route path="/bills/review" element={<NewBillReview />} />
          </Routes>
        </MemoryRouter>
      </Providers>
    );

    // Total is 10 from seedDraft, items are []. 0 vs 10 → banner visible.
    expect(await screen.findByText(/items don't match/i)).toBeInTheDocument();

    // Add a row, then set its final_price to 10 → banner clears.
    await userEvent.click(screen.getByRole('button', { name: /add item/i }));
    // Both desktop row + mobile card render in JSDOM (md:hidden is CSS only),
    // so multiple inputs share the testid. Drive the first one — they all
    // map to the same store item.
    const priceInputs = await screen.findAllByTestId('item-final-price-0');
    const priceInput = priceInputs[0]!;
    await userEvent.clear(priceInput);
    await userEvent.type(priceInput, '10');

    await waitFor(() => {
      expect(screen.queryByText(/items don't match/i)).toBeNull();
    });

    // Delete the row → banner returns. Both row + card expose their own
    // delete button; click the first.
    const deleteButtons = screen.getAllByRole('button', {
      name: /delete item/i,
    });
    await userEvent.click(deleteButtons[0]!);
    await userEvent.click(screen.getByRole('button', { name: /^confirm$/i }));
    expect(await screen.findByText(/items don't match/i)).toBeInTheDocument();
  });

  function renderReview(): void {
    render(
      <Providers>
        <MemoryRouter initialEntries={['/bills/review']}>
          <Routes>
            <Route path="/dashboard" element={<LocationProbe />} />
            <Route path="/bills/confirmed" element={<LocationProbe />} />
            <Route path="/bills/review" element={<NewBillReview />} />
          </Routes>
        </MemoryRouter>
      </Providers>
    );
  }

  const item = (sub: typeof CAT | null): ParsedBillItem => ({
    id: 'i1',
    name: 'Milk',
    quantity: 1,
    unit: 'piece',
    weight_kg: null,
    price_per_kg: null,
    final_price: 10,
    sub_category: sub,
    category_confidence: 1,
  });

  const saveButton = (): HTMLElement =>
    screen.getByRole('button', { name: /^save$/i });

  describe('saving', () => {
    beforeEach(() => {
      delete document.body.dataset.pathname;
      vi.mocked(household.handleForbidden).mockClear();
    });

    it('confirms the draft with the built payload', async () => {
      seedDraft({ items: [item(CAT)] });
      const expected = buildConfirmPayload(
        useBillDraftStore.getState().edits,
        todayIso()
      );
      mock.onPost('/households/hh-1/bills/d1/confirm').reply(201, {});
      renderReview();
      await userEvent.click(saveButton());
      await waitFor(() => {
        expect(document.body.dataset.pathname).toBe('/bills/confirmed');
      });
      expect(JSON.parse(mock.history.post[0]!.data as string)).toEqual(
        expected
      );
      expect(useBillDraftStore.getState().file).toBeNull();
      expect(await screen.findByText('Bill saved')).toBeInTheDocument();
    });

    it('invalidates the household bills and markets caches after save', async () => {
      const spy = vi.spyOn(client, 'invalidateQueries');
      seedDraft({ items: [item(CAT)] });
      mock.onPost('/households/hh-1/bills/d1/confirm').reply(201, {});
      renderReview();
      await userEvent.click(saveButton());
      await waitFor(() => {
        expect(spy).toHaveBeenCalledWith({
          queryKey: ['households', 'hh-1', 'bills'],
        });
      });
      expect(spy).toHaveBeenCalledWith({
        queryKey: ['households', 'hh-1', 'markets'],
      });
      expect(spy).toHaveBeenCalledWith({
        queryKey: ['households', 'hh-1', 'dashboard'],
      });
    });

    it('create mode posts to the household bills and gates Save on categories', async () => {
      seedDraft({ mode: 'create', items: [item(null)] });
      mock.onPost('/households/hh-1/bills').reply(201, {});
      renderReview();
      expect(saveButton()).toBeDisabled();
      expect(
        screen.getByText(
          'Pick a category or a group for every line before saving.'
        )
      ).toBeInTheDocument();
      act(() => {
        useBillDraftStore.getState().updateItem(0, { sub_category: CAT });
      });
      await waitFor(() => {
        expect(saveButton()).toBeEnabled();
      });
      await userEvent.click(saveButton());
      await waitFor(() => {
        expect(document.body.dataset.pathname).toBe('/bills/confirmed');
      });
      expect(mock.history.post[0]!.url).toBe('/households/hh-1/bills');
    });

    it('create mode saves a line with only a group', async () => {
      seedDraft({ mode: 'create', items: [item(null)] });
      mock.onPost('/households/hh-1/bills').reply(201, {});
      renderReview();
      act(() => {
        useBillDraftStore.getState().updateItem(0, {
          group: { id: 'g2', name: 'Pets', manual: true },
        });
      });
      await waitFor(() => {
        expect(saveButton()).toBeEnabled();
      });
      await userEvent.click(saveButton());
      await waitFor(() => {
        expect(mock.history.post).toHaveLength(1);
      });
      const body = JSON.parse(mock.history.post[0]?.data as string) as {
        items: { group_id?: string }[];
      };
      expect(body.items[0]?.group_id).toBe('g2');
    });

    it('create mode blocks a line whose group was reset', async () => {
      seedDraft({ mode: 'create', items: [item(null)] });
      renderReview();
      act(() => {
        useBillDraftStore.getState().updateItem(0, {
          group: { id: 'g2', name: 'Pets', manual: true },
        });
      });
      await waitFor(() => {
        expect(saveButton()).toBeEnabled();
      });
      act(() => {
        useBillDraftStore.getState().updateItem(0, { group: null });
      });
      await waitFor(() => {
        expect(saveButton()).toBeDisabled();
      });
      expect(
        screen.getByText(
          'Pick a category or a group for every line before saving.'
        )
      ).toBeInTheDocument();
    });

    it('create mode blocks a line with only a non-manual group', () => {
      seedDraft({ mode: 'create', items: [item(null)] });
      renderReview();
      act(() => {
        useBillDraftStore.getState().updateItem(0, {
          group: { id: 'g1', name: 'Food', manual: false },
        });
      });
      expect(saveButton()).toBeDisabled();
      expect(
        screen.getByText(
          'Pick a category or a group for every line before saving.'
        )
      ).toBeInTheDocument();
    });

    it('create mode saves a line with only a category', async () => {
      seedDraft({ mode: 'create', items: [item(null)] });
      mock.onPost('/households/hh-1/bills').reply(201, {});
      renderReview();
      act(() => {
        useBillDraftStore
          .getState()
          .updateItem(0, { category: { id: 'c1', name: 'Food' } });
      });
      await waitFor(() => {
        expect(saveButton()).toBeEnabled();
      });
      expect(
        screen.queryByText(
          'Pick a category or a group for every line before saving.'
        )
      ).toBeNull();
      await userEvent.click(saveButton());
      await waitFor(() => {
        expect(mock.history.post).toHaveLength(1);
      });
      const body = JSON.parse(mock.history.post[0]!.data as string) as {
        items: Record<string, unknown>[];
      };
      expect(body.items[0]).toMatchObject({ category_id: 'c1' });
      expect(body.items[0]).not.toHaveProperty('sub_category_id');
    });

    it('disables Save until an emptied total is filled in again', async () => {
      seedDraft();
      renderReview();
      const total = screen.getByLabelText('Total amount');
      await userEvent.clear(total);
      expect(saveButton()).toBeDisabled();
      await userEvent.type(total, '12,5');
      expect(saveButton()).toBeEnabled();
    });

    it('disables Save while a line price is empty', () => {
      seedDraft({ items: [item(CAT)] });
      renderReview();
      act(() => {
        useBillDraftStore.getState().updateItem(0, { final_price: null });
      });
      expect(saveButton()).toBeDisabled();
    });

    it('create mode shows the shop-name hint', () => {
      seedDraft({ mode: 'create', items: [item(CAT)] });
      renderReview();
      expect(
        screen.getByText("The shop name can't be saved for this bill.")
      ).toBeInTheDocument();
    });

    it('disables Save when the draft belongs to another household', () => {
      seedDraft({ hid: 'hh-2', items: [item(CAT)] });
      renderReview();
      expect(
        screen.getByText(/This draft belongs to Family Budget\./)
      ).toBeInTheDocument();
      expect(saveButton()).toBeDisabled();
    });

    it("offers to switch to the draft's budget", async () => {
      seedDraft({ hid: 'hh-2', items: [item(CAT)] });
      renderReview();
      await userEvent.click(
        screen.getByRole('button', { name: 'Switch to Family Budget' })
      );
      expect(household.setActiveHouseholdId).toHaveBeenCalledWith('hh-2');
    });

    it("doesn't show a raw id when the draft's household is unknown", () => {
      seedDraft({ hid: 'hh-gone', items: [item(CAT)] });
      renderReview();
      expect(
        screen.getByText(
          'This draft belongs to a budget you can no longer access.'
        )
      ).toBeInTheDocument();
      expect(screen.queryByText(/hh-gone/)).toBeNull();
      expect(screen.queryByRole('button', { name: /^Switch to/ })).toBeNull();
      expect(saveButton()).toBeDisabled();
    });

    it('renders repeated validation messages without a key clash', async () => {
      const consoleError = vi
        .spyOn(console, 'error')
        .mockImplementation(() => undefined);
      seedDraft({ items: [item(CAT)] });
      mock
        .onPost('/households/hh-1/bills/d1/confirm')
        .reply(400, { message: ['bad line', 'bad line'] });
      renderReview();
      await userEvent.click(saveButton());
      await waitFor(() => {
        expect(screen.getAllByText('bad line')).toHaveLength(2);
      });
      expect(consoleError).not.toHaveBeenCalled();
      consoleError.mockRestore();
    });

    it('shows validation messages on 400 and keeps the store', async () => {
      seedDraft({ items: [item(CAT)] });
      mock
        .onPost('/households/hh-1/bills/d1/confirm')
        .reply(400, { message: ['total_amount must be positive'] });
      renderReview();
      await userEvent.click(saveButton());
      expect(
        await screen.findByText('total_amount must be positive')
      ).toBeInTheDocument();
      expect(useBillDraftStore.getState().file).not.toBeNull();
    });

    it('404 clears and goes to /dashboard', async () => {
      seedDraft({ items: [item(CAT)] });
      mock.onPost('/households/hh-1/bills/d1/confirm').reply(404, {});
      renderReview();
      await userEvent.click(saveButton());
      await waitFor(() => {
        expect(document.body.dataset.pathname).toBe('/dashboard');
      });
      expect(
        await screen.findByText('This draft no longer exists.')
      ).toBeInTheDocument();
      expect(useBillDraftStore.getState().file).toBeNull();
    });

    it('409 clears and goes to /bills/confirmed', async () => {
      seedDraft({ items: [item(CAT)] });
      mock.onPost('/households/hh-1/bills/d1/confirm').reply(409, {});
      renderReview();
      await userEvent.click(saveButton());
      await waitFor(() => {
        expect(document.body.dataset.pathname).toBe('/bills/confirmed');
      });
      expect(
        await screen.findByText('This bill was already confirmed.')
      ).toBeInTheDocument();
      expect(useBillDraftStore.getState().file).toBeNull();
    });

    it('403 calls handleForbidden, clears and goes to /dashboard', async () => {
      seedDraft({ items: [item(CAT)] });
      mock.onPost('/households/hh-1/bills/d1/confirm').reply(403, {});
      renderReview();
      await userEvent.click(saveButton());
      await waitFor(() => {
        expect(document.body.dataset.pathname).toBe('/dashboard');
      });
      expect(household.handleForbidden).toHaveBeenCalledTimes(1);
      expect(useBillDraftStore.getState().file).toBeNull();
    });

    it('shows a toast and keeps edits on other errors', async () => {
      seedDraft({ items: [item(CAT)] });
      mock.onPost('/households/hh-1/bills/d1/confirm').reply(500, {});
      renderReview();
      await userEvent.click(saveButton());
      expect(
        await screen.findByText('Could not save the bill. Please try again.')
      ).toBeInTheDocument();
      expect(useBillDraftStore.getState().file).not.toBeNull();
    });

    it('disables Save while saving', async () => {
      seedDraft({ items: [item(CAT)] });
      mock
        .onPost('/households/hh-1/bills/d1/confirm')
        .reply(() => new Promise(() => undefined));
      renderReview();
      await userEvent.click(saveButton());
      await waitFor(() => {
        expect(saveButton()).toBeDisabled();
      });
    });
  });

  it('Cancel is disabled while saving', async () => {
    seedDraft({ items: [item(CAT)] });
    mock
      .onPost('/households/hh-1/bills/d1/confirm')
      .reply(() => new Promise(() => undefined));
    renderReview();
    await userEvent.click(saveButton());
    const cancel = screen.getByRole('button', { name: /cancel/i });
    await waitFor(() => {
      expect(cancel).toBeDisabled();
    });
    expect(mock.history.delete).toHaveLength(0);
  });

  describe('discarding', () => {
    beforeEach(() => {
      delete document.body.dataset.pathname;
    });

    it('Cancel without edits deletes the draft', async () => {
      seedDraft();
      mock.onDelete('/households/hh-1/bills/d1').reply(204);
      renderReview();
      await userEvent.click(screen.getByRole('button', { name: /cancel/i }));
      await waitFor(() => {
        expect(document.body.dataset.pathname).toBe('/dashboard');
      });
      expect(mock.history.delete).toHaveLength(1);
      expect(useBillDraftStore.getState().file).toBeNull();
    });

    it('Discard after edits deletes the draft', async () => {
      seedDraft();
      mock.onDelete('/households/hh-1/bills/d1').reply(204);
      renderReview();
      const market = screen.getByDisplayValue('Lidl');
      await userEvent.clear(market);
      await userEvent.type(market, 'Rewe');
      await userEvent.click(screen.getByRole('button', { name: /cancel/i }));
      await userEvent.click(
        await screen.findByRole('button', { name: /^discard$/i })
      );
      await waitFor(() => {
        expect(mock.history.delete).toHaveLength(1);
      });
      expect(mock.history.delete[0]!.url).toBe('/households/hh-1/bills/d1');
    });

    it('Cancel in create mode sends no DELETE', async () => {
      seedDraft({ mode: 'create' });
      renderReview();
      await userEvent.click(screen.getByRole('button', { name: /cancel/i }));
      await waitFor(() => {
        expect(document.body.dataset.pathname).toBe('/dashboard');
      });
      expect(mock.history.delete).toHaveLength(0);
    });
  });
});

describe('NewBillReview duplicates', () => {
  let mock: MockAdapter;
  const CAND: PossibleDuplicate = {
    id: 'b0',
    bill_date: '2026-10-03',
    total_amount: 412.5,
    currency: 'MDL',
    market_name: 'Linella',
    created_by_name: 'Ana',
    match: 'strong',
  };
  const ITEM: ParsedBillItem = {
    name: 'MILK',
    quantity: 1,
    unit: 'piece',
    weight_kg: null,
    price_per_kg: null,
    final_price: 10,
    sub_category: CAT,
    category_confidence: 1,
  };

  beforeEach(() => {
    mock = new MockAdapter(apiClient);
    mock.onGet('/households/hh-1/sub-categories').reply(200, []);
    Object.defineProperty(URL, 'createObjectURL', {
      value: vi.fn(() => 'blob:fake'),
      configurable: true,
    });
    Object.defineProperty(URL, 'revokeObjectURL', {
      value: vi.fn(),
      configurable: true,
    });
    useBillDraftStore.getState().clear();
    delete document.body.dataset.pathname;
  });

  afterEach(() => {
    mock.restore();
  });

  const renderReview = (): void => {
    render(
      <Providers>
        <MemoryRouter initialEntries={['/bills/review']}>
          <Routes>
            <Route path="/bills/review" element={<NewBillReview />} />
            <Route path="/bills/confirmed" element={<LocationProbe />} />
            <Route path="/bills/confirmed/:id" element={<LocationProbe />} />
          </Routes>
        </MemoryRouter>
      </Providers>
    );
  };

  const captureConfirm = (): { body?: Record<string, unknown> } => {
    const seen: { body?: Record<string, unknown> } = {};
    mock.onPost('/households/hh-1/bills/d1/confirm').reply((config) => {
      seen.body = JSON.parse(config.data as string) as Record<string, unknown>;
      return [200, { id: 'd1' }];
    });
    return seen;
  };

  it('shows the duplicate banner from the parse response', () => {
    seedDraft({ possible_duplicates: [CAND] });
    renderReview();
    expect(
      screen.getByText(/Ana already added this on Oct 3/)
    ).toBeInTheDocument();
  });

  it('Mark then Save sends duplicate_of_id with confirm', async () => {
    seedDraft({ possible_duplicates: [CAND] });
    const seen = captureConfirm();
    renderReview();
    await userEvent.click(
      screen.getByRole('button', { name: 'Mark as duplicate' })
    );
    await userEvent.click(screen.getByRole('button', { name: /save/i }));
    await waitFor(() => expect(seen.body).toBeDefined());
    expect(seen.body?.duplicate_of_id).toBe('b0');
  });

  it('Undo removes the link', async () => {
    seedDraft({ possible_duplicates: [CAND] });
    const seen = captureConfirm();
    renderReview();
    await userEvent.click(
      screen.getByRole('button', { name: 'Mark as duplicate' })
    );
    await userEvent.click(screen.getByRole('button', { name: 'Undo' }));
    await userEvent.click(screen.getByRole('button', { name: /save/i }));
    await waitFor(() => expect(seen.body).toBeDefined());
    expect(seen.body).not.toHaveProperty('duplicate_of_id');
  });

  it('Keep both hides the candidate and calls dismiss-duplicate on the draft', async () => {
    seedDraft({ possible_duplicates: [CAND] });
    let dismissBody: unknown;
    mock
      .onPost('/households/hh-1/bills/d1/dismiss-duplicate')
      .reply((config) => {
        dismissBody = JSON.parse(config.data as string);
        return [500, {}];
      });
    renderReview();
    await userEvent.click(screen.getByRole('button', { name: 'Keep both' }));
    expect(
      screen.queryByText(/Ana already added this/)
    ).not.toBeInTheDocument();
    await waitFor(() => expect(dismissBody).toEqual({ other_bill_id: 'b0' }));
    // Best effort: a failed dismiss shows no error.
    expect(screen.queryByText(/could not save/i)).not.toBeInTheDocument();
  });

  it('404 on confirm with a link stays on the page and drops the link', async () => {
    seedDraft({ possible_duplicates: [CAND] });
    mock.onPost('/households/hh-1/bills/d1/confirm').reply(404, {});
    renderReview();
    await userEvent.click(
      screen.getByRole('button', { name: 'Mark as duplicate' })
    );
    await userEvent.click(screen.getByRole('button', { name: /save/i }));
    expect(
      await screen.findByText(
        "Couldn't link: the original bill no longer exists."
      )
    ).toBeInTheDocument();
    expect(document.body.dataset.pathname).toBeUndefined();
    // The original is gone, so it is no longer offered.
    expect(screen.queryByText(/Ana already added this/)).toBeNull();
    expect(screen.queryByText(/Will be saved as a duplicate/)).toBeNull();
  });

  it('create mode: 201 with possible_duplicates opens the bill detail', async () => {
    seedDraft({ mode: 'create', items: [ITEM] });
    mock
      .onPost('/households/hh-1/bills')
      .reply(201, { id: 'n1', possible_duplicates: [CAND] });
    renderReview();
    await userEvent.click(screen.getByRole('button', { name: /save/i }));
    await waitFor(() =>
      expect(document.body.dataset.pathname).toBe('/bills/confirmed/n1')
    );
  });

  it('create mode: 201 without candidates goes to the list', async () => {
    seedDraft({ mode: 'create', items: [ITEM] });
    mock
      .onPost('/households/hh-1/bills')
      .reply(201, { id: 'n1', possible_duplicates: [] });
    renderReview();
    await userEvent.click(screen.getByRole('button', { name: /save/i }));
    await waitFor(() =>
      expect(document.body.dataset.pathname).toBe('/bills/confirmed')
    );
  });

  it('invalid receipt time blocks Save with an inline error', async () => {
    seedDraft();
    renderReview();
    act(() => {
      useBillDraftStore.getState().updateEdits({ purchase_time: '25:00' });
    });
    await userEvent.click(screen.getByRole('button', { name: /save/i }));
    expect(
      screen.getByText(
        'Check the receipt fields: up to 64 characters, time as HH:MM.'
      )
    ).toBeInTheDocument();
    expect(mock.history.post).toHaveLength(0);
  });

  it('receipt fields are sent on confirm', async () => {
    seedDraft();
    const seen = captureConfirm();
    renderReview();
    await userEvent.type(
      screen.getByLabelText('Receipt register ID'),
      'J403001234'
    );
    await userEvent.click(screen.getByRole('button', { name: /save/i }));
    await waitFor(() => expect(seen.body).toBeDefined());
    expect(seen.body?.fiscal_register_id).toBe('J403001234');
  });
});
