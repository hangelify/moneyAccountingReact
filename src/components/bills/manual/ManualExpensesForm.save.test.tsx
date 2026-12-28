import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type MockAdapter from 'axios-mock-adapter';
import { Toaster } from '@/components/ui/toaster';
import { tokenStorage } from '@/auth/tokenStorage';
import { mockMatchMedia } from '@/test/matchMedia';
import { readDraft, writeDraft } from './manualDraft';
import type { ManualRow } from './manualRow';
import {
  BATCH_URL,
  field,
  makeProps,
  newMock,
  ready,
  renderForm,
  sentBody,
} from './manualTestKit';

const row = (amount: number, category = 'c1'): ManualRow => ({
  bill_date: '2026-12-13',
  amount,
  category: {
    category: { id: category, name: category === 'c1' ? 'Dairy' : 'Snacks' },
    sub_category: null,
  },
  note: '',
  market: null,
  currency: null,
  parts: [],
});

function seed(hid = 'hh-1', rows = [row(1), row(2), row(3)]): void {
  writeDraft('u1', hid, { client_batch_id: `key-${hid}`, rows });
}

const save = (): Promise<void> =>
  userEvent.click(screen.getByRole('button', { name: 'Save' }));
const posts = (mock: MockAdapter): number =>
  mock.history.post.filter((r) => r.url === BATCH_URL).length;

describe('ManualExpensesForm saving', () => {
  let mock: MockAdapter;
  let media: ReturnType<typeof mockMatchMedia>;

  beforeEach(() => {
    localStorage.clear();
    mock = newMock();
    media = mockMatchMedia(true);
    vi.spyOn(tokenStorage, 'getAccessToken').mockReturnValue('t');
  });
  afterEach(() => {
    mock.restore();
    media.restore();
    vi.restoreAllMocks();
  });

  it('201 calls onSaved, clears the draft, toasts and invalidates the lists', async () => {
    seed();
    mock
      .onPost(BATCH_URL)
      .reply(201, { client_batch_id: 'key-hh-1', bills: [{}, {}, {}] });
    const props = makeProps();
    const { client } = renderForm(props);
    render(<Toaster />);
    const invalidate = vi.spyOn(client, 'invalidateQueries');
    await ready();
    await save();

    await waitFor(() => expect(props.onSaved).toHaveBeenCalled());
    expect(await screen.findByText('Saved 3 expenses')).toBeInTheDocument();
    expect(readDraft('u1', 'hh-1')).toBeNull();
    const keys = invalidate.mock.calls.map((c) => c[0]?.queryKey);
    expect(keys).toEqual(
      expect.arrayContaining([
        ['households', 'hh-1', 'bills'],
        ['households', 'hh-1', 'dashboard'],
        ['households', 'hh-1', 'markets'],
        ['households', 'hh-1', 'categories', 'recent'],
      ])
    );
  });

  it('200 replay is treated as saved', async () => {
    seed();
    mock
      .onPost(BATCH_URL)
      .reply(200, { client_batch_id: 'key-hh-1', bills: [] });
    const props = makeProps();
    renderForm(props);
    await ready();
    await save();
    await waitFor(() => expect(props.onSaved).toHaveBeenCalled());
  });

  it("400 with errors marks row 2's category and focuses it; the draft stays, not pending", async () => {
    seed();
    mock.onPost(BATCH_URL).reply(400, {
      message: 'Some rows are invalid',
      errors: [
        { index: 1, field: 'category_id', message: 'Category not found' },
      ],
    });
    const props = makeProps();
    renderForm(props);
    await ready();
    await save();

    expect(await screen.findByText('Category not found')).toBeInTheDocument();
    await waitFor(() => expect(field(1, 'category')).toHaveFocus());
    expect(props.onSaved).not.toHaveBeenCalled();
    const draft = readDraft('u1', 'hh-1');
    expect(draft?.rows).toHaveLength(3);
    expect(draft?.pending).toBeUndefined();
  });

  it.each([
    ['category_id', 'category'],
    ['market_id', 'market'],
    ['currency', 'currency'],
  ])('a 400 on %s marks the %s field and links its error', async (name, id) => {
    seed();
    mock.onPost(BATCH_URL).reply(400, {
      message: 'Some rows are invalid',
      errors: [{ index: 1, field: name, message: 'Not accepted' }],
    });
    renderForm();
    await ready();
    expect(field(1, 'category')).not.toHaveAttribute('aria-invalid');
    await save();

    await screen.findByText('Not accepted');
    expect(field(1, id)).toHaveAttribute('aria-invalid', 'true');
    expect(field(1, id)).toHaveAccessibleDescription('Not accepted');
    expect(field(0, 'category')).not.toHaveAttribute('aria-invalid');
  });

  it('a network error locks the rows and Retry resends the stored body with the same key', async () => {
    seed();
    mock.onPost(BATCH_URL).networkErrorOnce();
    renderForm();
    await ready();
    await save();

    expect(
      await screen.findByText('Saving was not confirmed')
    ).toBeInTheDocument();
    expect(field(0, 'amount')).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Clear' })).toBeDisabled();
    expect(readDraft('u1', 'hh-1')).toMatchObject({ pending: true });

    const first = sentBody(mock);
    mock
      .onPost(BATCH_URL)
      .reply(201, { client_batch_id: 'key-hh-1', bills: [] });
    await userEvent.click(screen.getByRole('button', { name: 'Retry' }));
    await waitFor(() => expect(posts(mock)).toBe(2));
    const second = JSON.parse(mock.history.post[1]?.data as string) as unknown;
    expect(second).toEqual(first);
    expect(first.client_batch_id).toBe('key-hh-1');
  });

  it('the lock survives a remount and is per household', async () => {
    seed();
    seed('hh-2', [row(9)]);
    mock.onPost(BATCH_URL).reply(503);
    const first = renderForm();
    await ready();
    await save();
    await screen.findByText('Saving was not confirmed');
    first.unmount();

    const other = renderForm(makeProps({ hid: 'hh-2' }));
    await waitFor(() => expect(field(0, 'amount')).not.toBeDisabled());
    expect(
      screen.queryByText('Saving was not confirmed')
    ).not.toBeInTheDocument();
    other.unmount();

    renderForm();
    expect(
      await screen.findByText('Saving was not confirmed')
    ).toBeInTheDocument();
    expect(field(0, 'amount')).toBeDisabled();
  });

  it('a 400 on retry unlocks with the errors; a second network error stays locked', async () => {
    seed();
    mock.onPost(BATCH_URL).networkErrorOnce();
    mock.onPost(BATCH_URL).networkErrorOnce();
    renderForm();
    await ready();
    await save();
    await screen.findByText('Saving was not confirmed');

    await userEvent.click(screen.getByRole('button', { name: 'Retry' }));
    await waitFor(() => expect(posts(mock)).toBe(2));
    expect(screen.getByText('Saving was not confirmed')).toBeInTheDocument();

    mock.onPost(BATCH_URL).reply(400, {
      message: ['rows.0.amount must not be greater than 1000000000000'],
    });
    await userEvent.click(screen.getByRole('button', { name: 'Retry' }));
    expect(
      await screen.findByText(
        'rows.0.amount must not be greater than 1000000000000'
      )
    ).toBeInTheDocument();
    expect(
      screen.queryByText('Saving was not confirmed')
    ).not.toBeInTheDocument();
    expect(field(0, 'amount')).not.toBeDisabled();
  });

  it('429 toasts and keeps rows editable', async () => {
    seed();
    mock
      .onPost(BATCH_URL)
      .reply(429, { message: 'Too many' }, { 'retry-after': '30' });
    renderForm();
    render(<Toaster />);
    await ready();
    await save();
    expect(
      await screen.findByText('Too many requests. Try again in 30 s.')
    ).toBeInTheDocument();
    expect(field(0, 'amount')).not.toBeDisabled();
  });

  it('403 calls onForbidden', async () => {
    seed();
    mock.onPost(BATCH_URL).reply(403, { message: 'Forbidden' });
    const props = makeProps();
    renderForm(props);
    await ready();
    await save();
    await waitFor(() => expect(props.onForbidden).toHaveBeenCalled());
  });

  it('a double click on Save sends one request', async () => {
    seed();
    mock
      .onPost(BATCH_URL)
      .reply(
        () =>
          new Promise((resolve) =>
            setTimeout(
              () => resolve([201, { client_batch_id: 'k', bills: [] }]),
              50
            )
          )
      );
    renderForm();
    await ready();
    await userEvent.dblClick(screen.getByRole('button', { name: 'Save' }));
    await waitFor(() => expect(posts(mock)).toBe(1));
    await new Promise((r) => setTimeout(r, 100));
    expect(posts(mock)).toBe(1);
  });
});

describe('ManualExpensesForm saving: the key stays safe', () => {
  let mock: MockAdapter;
  let media: ReturnType<typeof mockMatchMedia>;

  beforeEach(() => {
    localStorage.clear();
    mock = newMock();
    media = mockMatchMedia(true);
    vi.spyOn(tokenStorage, 'getAccessToken').mockReturnValue('t');
  });
  afterEach(() => {
    mock.restore();
    media.restore();
    vi.restoreAllMocks();
  });

  async function lockByNetworkError(): Promise<void> {
    seed();
    mock.onPost(BATCH_URL).networkErrorOnce();
    renderForm();
    render(<Toaster />);
    await ready();
    await save();
    await screen.findByRole('button', { name: 'Retry' });
  }

  it('rows are locked and the draft is pending while the save is in flight', async () => {
    seed();
    let answer: ((v: [number, unknown]) => void) | undefined;
    mock.onPost(BATCH_URL).reply(
      () =>
        new Promise((resolve) => {
          answer = resolve;
        })
    );
    renderForm();
    await ready();
    await save();
    await waitFor(() => expect(field(0, 'amount')).toBeDisabled());
    expect(screen.getByRole('button', { name: 'Add row' })).toBeDisabled();
    expect(readDraft('u1', 'hh-1')?.pending).toBe(true);
    expect(readDraft('u1', 'hh-1')?.sent?.client_batch_id).toBe('key-hh-1');
    answer?.([201, { client_batch_id: 'key-hh-1', bills: [{}, {}, {}] }]);
    await waitFor(() => expect(readDraft('u1', 'hh-1')).toBeNull());
  });

  it('a 429 on retry keeps the rows locked', async () => {
    await lockByNetworkError();
    mock.onPost(BATCH_URL).replyOnce(429, { message: 'slow down' });
    await userEvent.click(screen.getByRole('button', { name: 'Retry' }));
    await waitFor(() => expect(posts(mock)).toBe(2));
    expect(await screen.findByRole('button', { name: 'Retry' })).toBeEnabled();
    expect(field(0, 'amount')).toBeDisabled();
    expect(readDraft('u1', 'hh-1')?.pending).toBe(true);
  });

  it('a 401 on retry ends the session but keeps the lock in the draft', async () => {
    await lockByNetworkError();
    vi.mocked(tokenStorage.getAccessToken).mockReturnValue(null);
    mock.onPost(BATCH_URL).replyOnce(401, { message: 'Unauthorized' });
    await userEvent.click(screen.getByRole('button', { name: 'Retry' }));
    await waitFor(() => expect(posts(mock)).toBe(2));
    expect(readDraft('u1', 'hh-1')?.pending).toBe(true);
  });

  it('plain Enter in an amount does not save', async () => {
    seed();
    mock
      .onPost(BATCH_URL)
      .reply(201, { client_batch_id: 'key-hh-1', bills: [{}, {}, {}] });
    renderForm();
    await ready();
    await userEvent.type(field(0, 'amount'), '{Enter}');
    await userEvent.type(field(0, 'bill_date'), '{Enter}');
    await new Promise((r) => setTimeout(r, 50));
    expect(posts(mock)).toBe(0);
  });
});
