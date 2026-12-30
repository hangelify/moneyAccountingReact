import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
} from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import {
  onlineManager,
  QueryClient,
  QueryClientProvider,
} from '@tanstack/react-query';
import { MemoryRouter, useLocation } from 'react-router-dom';
import MockAdapter from 'axios-mock-adapter';
import type { ReactElement } from 'react';
import { apiClient } from '@/auth/apiClient';
import type { HouseholdContextValue } from '@/contexts/HouseholdContext';
import {
  HouseholdTestProvider,
  makeHouseholdValue,
  TEST_HOUSEHOLDS,
} from '@/test/household';
import { BankImportDialog } from './BankImportDialog';

const UPLOAD_1 = '/households/hh-1/bank-imports';
const UPLOAD_2 = '/households/hh-2/bank-imports';
const READING = 'Reading the statement…';
const DROP = /Drop a PDF here or click to choose/;
const CONNECTION =
  'The connection was lost. The statement may already be uploaded: choose the same file to check.';
const FAILED = "The statement wasn't imported. Please try again.";

const second = makeHouseholdValue({
  activeHousehold: TEST_HOUSEHOLDS[1] ?? null,
});

function makeFile(
  name = 'june.pdf',
  type = 'application/pdf',
  size = 1024
): File {
  const file = new File(['%PDF'], name, { type });
  Object.defineProperty(file, 'size', { value: size });
  return file;
}

function LocationProbe(): ReactElement {
  const { pathname, search } = useLocation();
  return <span data-testid="loc">{pathname + search}</span>;
}

interface Rendered {
  onOpenChange: ReturnType<typeof vi.fn>;
  update: (next: { open?: boolean; value?: HouseholdContextValue }) => void;
  unmountDialog: () => void;
}

function renderDialog(
  value: HouseholdContextValue = makeHouseholdValue()
): Rendered {
  const onOpenChange = vi.fn();
  const client = new QueryClient();
  let props = { open: true, value };
  const tree = (mounted = true): ReactElement => (
    <QueryClientProvider client={client}>
      <HouseholdTestProvider value={props.value}>
        <MemoryRouter>
          <LocationProbe />
          {mounted && (
            <BankImportDialog open={props.open} onOpenChange={onOpenChange} />
          )}
        </MemoryRouter>
      </HouseholdTestProvider>
    </QueryClientProvider>
  );
  const { rerender } = render(tree());
  return {
    onOpenChange,
    update: (next) => {
      props = { ...props, ...next };
      rerender(tree());
    },
    unmountDialog: () => rerender(tree(false)),
  };
}

/** The drop area; `name` is its title while a statement is being read. */
const area = (name: RegExp | string = DROP): HTMLElement =>
  screen.getByRole('button', { name });

function choose(file: File = makeFile()): void {
  fireEvent.drop(area(), { dataTransfer: { files: [file] } });
}

/** A server that answers only when told to. */
function heldReply(mock: MockAdapter): (reply: [number, unknown]) => void {
  const held: { answer?: (reply: [number, unknown]) => void } = {};
  mock.onPost(UPLOAD_1).reply(
    () =>
      new Promise((resolve) => {
        held.answer = resolve;
      })
  );
  return (reply) => held.answer?.(reply);
}

const location = (): string | null => screen.getByTestId('loc').textContent;

/** Lets a late reply reach the app, if anything still listens to it. */
const settle = (): Promise<void> =>
  act(async () => {
    await new Promise((resolve) => setTimeout(resolve, 20));
  });

describe('BankImportDialog', () => {
  let mock: MockAdapter;
  beforeEach(() => {
    mock = new MockAdapter(apiClient);
  });
  afterEach(() => {
    vi.useRealTimers();
    onlineManager.setOnline(true);
    mock.restore();
  });

  it('uploads a chosen PDF at once and opens its import', async () => {
    const answer = heldReply(mock);
    const { onOpenChange } = renderDialog();
    const input = document.querySelector<HTMLInputElement>('input[type=file]');
    if (!input) throw new Error('no file input');
    expect(input).toHaveAttribute('accept', 'application/pdf,.pdf');
    await userEvent.upload(input, makeFile());

    await screen.findByText(READING, { selector: '[role=status]' });
    expect(area(READING)).toHaveAttribute('aria-disabled', 'true');
    await waitFor(() => expect(mock.history.post).toHaveLength(1));
    expect(onOpenChange).not.toHaveBeenCalled();

    answer([201, { id: 'i1' }]);
    await waitFor(() => expect(onOpenChange).toHaveBeenCalledWith(false));
    // The router commits a navigation in a transition, so a moment later.
    await waitFor(() => expect(location()).toBe('/bank-imports/i1?hid=hh-1'));
  });

  describe('budget', () => {
    it('is not asked for when there is only one', () => {
      renderDialog(
        makeHouseholdValue({ households: TEST_HOUSEHOLDS.slice(0, 1) })
      );
      expect(screen.queryByRole('combobox')).toBeNull();
    });

    it('is the active one, and choosing another makes that one active', async () => {
      const value = makeHouseholdValue();
      renderDialog(value);
      const select = screen.getByRole('combobox', { name: 'Budget' });
      expect(select).toHaveValue('hh-1');
      await userEvent.selectOptions(select, 'hh-2');
      expect(value.setActiveHouseholdId).toHaveBeenCalledWith('hh-2');
    });

    it('receives the statement', async () => {
      mock.onPost(UPLOAD_2).reply(201, { id: 'i2' });
      renderDialog(second);
      choose();
      await waitFor(() => expect(location()).toBe('/bank-imports/i2?hid=hh-2'));
    });

    it('cannot be changed while a statement is being read', async () => {
      heldReply(mock);
      renderDialog();
      choose();
      await screen.findByText(READING, { selector: '[role=status]' });
      expect(screen.getByRole('combobox', { name: 'Budget' })).toBeDisabled();
    });

    it('is missing: nothing can be uploaded', () => {
      renderDialog(
        makeHouseholdValue({
          status: 'empty',
          households: [],
          activeHousehold: null,
        })
      );
      expect(
        screen.getByText(
          "No budget available. Statements can't be imported right now."
        )
      ).toBeInTheDocument();
      choose();
      expect(area()).toHaveAttribute('aria-disabled', 'true');
      expect(mock.history.post).toHaveLength(0);
    });

    it('did not load: can be tried again', async () => {
      const value = makeHouseholdValue({
        status: 'error',
        households: [],
        activeHousehold: null,
      });
      renderDialog(value);
      expect(
        screen.getByText('Could not load your budgets.')
      ).toBeInTheDocument();
      expect(area()).toHaveAttribute('aria-disabled', 'true');
      await userEvent.click(screen.getByRole('button', { name: 'Try again' }));
      expect(value.refetch).toHaveBeenCalledTimes(1);
    });
  });

  describe('problems', () => {
    it.each([
      [makeFile('a.png', 'image/png'), 'Only PDF statements can be imported.'],
      [makeFile('a.pdf', '', 0), 'This file is empty. Choose another one.'],
      [
        makeFile('a.pdf', '', 5 * 1024 * 1024 + 1),
        'This file is larger than 5 MB.',
      ],
    ])('a bad file is not sent (%#)', (file, text) => {
      renderDialog();
      choose(file);
      expect(screen.getByRole('alert')).toHaveTextContent(text);
      expect(mock.history.post).toHaveLength(0);
      expect(area()).toHaveAttribute('aria-disabled', 'false');
    });

    it.each([
      [413, {}, 'This file is larger than 5 MB.'],
      [
        409,
        { reason: 'not_pending' },
        'This import was cancelled while the file was being read. Choose the file to upload it again.',
      ],
      [
        422,
        { reason: 'unsupported_file' },
        "We couldn't read this file as a bank statement. It may be password-protected, scanned, or from a bank we don't support yet.",
      ],
      [
        422,
        { reason: 'parse_failed' },
        "We recognized the bank, but couldn't read any operations in this statement.",
      ],
      [400, { message: 'secret detail' }, FAILED],
      [401, {}, FAILED],
      [500, {}, FAILED],
    ])('%i %o is explained', async (status, body, text) => {
      mock.onPost(UPLOAD_1).reply(status, body);
      mock.onPost('/auth/refresh').reply(500);
      renderDialog();
      choose();
      expect((await screen.findByRole('alert')).textContent).toBe(text);
      expect(area()).toHaveAttribute('aria-disabled', 'false');
      expect(location()).toBe('/');
    });

    it.each(['networkError', 'timeout'] as const)(
      '%s: the statement may be uploaded anyway',
      async (failure) => {
        mock.onPost(UPLOAD_1)[failure]();
        renderDialog();
        choose();
        expect((await screen.findByRole('alert')).textContent).toBe(CONNECTION);
      }
    );

    it('without a network it fails at once instead of waiting for one', async () => {
      onlineManager.setOnline(false);
      mock.onPost(UPLOAD_1).networkError();
      renderDialog();
      choose();
      expect(await screen.findByText(CONNECTION)).toBeInTheDocument();
      expect(mock.history.post).toHaveLength(1);
      expect(area()).toHaveAttribute('aria-disabled', 'false');
    });

    it('of one budget are not shown in another', async () => {
      const answer = heldReply(mock);
      const { update } = renderDialog();
      choose();
      await waitFor(() => expect(mock.history.post).toHaveLength(1));
      update({ value: second });
      answer([
        409,
        {
          reason: 'file_already_imported',
          import_id: 'i9',
          status: 'pending',
        },
      ]);
      await screen.findByRole('button', { name: DROP });
      expect(screen.queryByRole('alert')).toBeNull();
      expect(screen.queryByRole('link')).toBeNull();
    });

    it('a countdown started in one budget holds in another', async () => {
      const answer = heldReply(mock);
      const { update } = renderDialog();
      choose();
      await waitFor(() => expect(mock.history.post).toHaveLength(1));
      update({ value: second });
      answer([503, { reason: 'busy' }]);
      expect(await screen.findByRole('alert')).toHaveTextContent(
        'Another statement is being read.'
      );
      expect(area()).toHaveAttribute('aria-disabled', 'true');
    });

    it('a lost budget is left to the common message', async () => {
      const answer = heldReply(mock);
      renderDialog();
      choose();
      await screen.findByRole('button', { name: READING });
      await waitFor(() => expect(mock.history.post).toHaveLength(1));
      answer([403, {}]);
      await screen.findByRole('button', { name: DROP });
      expect(screen.queryByRole('alert')).toBeNull();
    });

    it.each([
      ['processing', 'This file is being read right now.'],
      ['pending', 'This statement is already uploaded and waits for review.'],
      ['confirmed', 'This statement has already been imported.'],
    ])('a repeated file (%s) leads to its import', async (status, text) => {
      mock.onPost(UPLOAD_1).reply(409, {
        reason: 'file_already_imported',
        import_id: 'i9',
        status,
      });
      const { onOpenChange } = renderDialog();
      choose();
      expect(await screen.findByRole('alert')).toHaveTextContent(text);
      const link = screen.getByRole('link', { name: 'Open the import' });
      expect(link).toHaveAttribute('href', '/bank-imports/i9?hid=hh-1');
      await userEvent.click(link);
      expect(onOpenChange).toHaveBeenCalledWith(false);
      await waitFor(() => expect(location()).toBe('/bank-imports/i9?hid=hh-1'));
    });

    it('the same file after a lost connection leads to its import', async () => {
      mock.onPost(UPLOAD_1).networkErrorOnce();
      mock.onPost(UPLOAD_1).reply(409, {
        reason: 'file_already_imported',
        import_id: 'i9',
        status: 'pending',
      });
      renderDialog();
      choose();
      expect(await screen.findByText(CONNECTION)).toBeInTheDocument();
      choose();
      expect(
        await screen.findByRole('link', { name: 'Open the import' })
      ).toBeInTheDocument();
      expect(screen.queryByText(CONNECTION)).toBeNull();
    });

    it.each([
      [503, { reason: 'busy' }, 5, 'Another statement is being read.'],
      [429, {}, 60, 'Too many uploads.'],
    ])(
      '%i %o holds the upload for %i s, even when closed',
      async (...[status, body, seconds, text]) => {
        vi.useFakeTimers();
        const pass = (ms: number): Promise<void> =>
          act(async () => {
            await vi.advanceTimersByTimeAsync(ms);
          });
        mock.onPost(UPLOAD_1).reply(status, body);
        const { update } = renderDialog();
        choose();
        await pass(0);
        const left = (s: number): string =>
          `${text} Try again in ${String(s)} s.`;
        expect(screen.getByRole('alert').textContent).toBe(left(seconds));
        expect(area()).toHaveAttribute('aria-disabled', 'true');

        update({ open: false });
        await pass(2000);
        update({ open: true });
        expect(screen.getByRole('alert').textContent).toBe(left(seconds - 2));
        update({ value: second });
        expect(screen.getByRole('alert')).toBeInTheDocument();

        await pass((seconds - 2) * 1000);
        expect(screen.queryByRole('alert')).toBeNull();
        expect(area()).toHaveAttribute('aria-disabled', 'false');
        expect(mock.history.post).toHaveLength(1);
      }
    );

    it('are gone after closing and reopening', () => {
      const { update } = renderDialog();
      choose(makeFile('a.png', 'image/png'));
      update({ open: false });
      update({ open: true });
      expect(area()).toBeInTheDocument();
      expect(screen.queryByRole('alert')).toBeNull();
    });

    it('are gone in another budget', () => {
      const { update } = renderDialog();
      choose(makeFile('a.png', 'image/png'));
      update({ value: second });
      expect(screen.queryByRole('alert')).toBeNull();
    });

    it('are gone when the next upload starts', async () => {
      heldReply(mock);
      renderDialog();
      choose(makeFile('a.png', 'image/png'));
      choose();
      await screen.findByText(READING, { selector: '[role=status]' });
      expect(screen.queryByRole('alert')).toBeNull();
    });
  });

  it('keeps the browser from opening a file dropped beside the area', () => {
    renderDialog();
    const title = screen.getByRole('heading', { name: 'Import from bank' });
    const dataTransfer = { files: [makeFile()] };
    expect(fireEvent.dragOver(title, { dataTransfer })).toBe(false);
    expect(fireEvent.drop(title, { dataTransfer })).toBe(false);
    expect(mock.history.post).toHaveLength(0);
  });

  describe('while a statement is being read', () => {
    it('does not close by accident', async () => {
      heldReply(mock);
      const { onOpenChange } = renderDialog();
      expect(screen.getByRole('button', { name: 'Close' })).toBeInTheDocument();
      choose();
      await screen.findByRole('button', { name: READING });
      expect(screen.queryByRole('button', { name: 'Close' })).toBeNull();
      await userEvent.keyboard('{Escape}');
      fireEvent.pointerDown(document.body);
      fireEvent.click(document.body);
      await settle();
      expect(onOpenChange).not.toHaveBeenCalled();
    });

    it('Cancel stops waiting, and a late reply leads nowhere', async () => {
      const answer = heldReply(mock);
      const { onOpenChange } = renderDialog();
      choose();
      await userEvent.click(
        await screen.findByRole('button', { name: 'Cancel' })
      );
      expect(mock.history.post).toHaveLength(1);
      expect(mock.history.post[0]?.signal?.aborted).toBe(true);
      expect(area()).toHaveAttribute('aria-disabled', 'false');

      answer([201, { id: 'i1' }]);
      await settle();
      expect(screen.queryByRole('alert')).toBeNull();
      expect(screen.queryByRole('button', { name: 'Cancel' })).toBeNull();
      expect(onOpenChange).not.toHaveBeenCalled();
      expect(location()).toBe('/');
    });

    it('signing out stops it, and a late reply leads nowhere', async () => {
      const answer = heldReply(mock);
      const { onOpenChange, unmountDialog } = renderDialog();
      choose();
      await waitFor(() => expect(mock.history.post).toHaveLength(1));
      unmountDialog();
      expect(mock.history.post[0]?.signal?.aborted).toBe(true);

      answer([201, { id: 'i1' }]);
      await settle();
      expect(onOpenChange).not.toHaveBeenCalled();
      expect(location()).toBe('/');
    });
  });

  it('closes by Escape when nothing is being read', async () => {
    const { onOpenChange } = renderDialog();
    await userEvent.keyboard('{Escape}');
    expect(onOpenChange).toHaveBeenCalledWith(false);
  });
});
