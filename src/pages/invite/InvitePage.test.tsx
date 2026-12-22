import '@/i18n';
import type { ReactNode } from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import type * as UseToastModule from '@/components/ui/use-toast';
import { ApiError } from '@/auth/apiError';
import { toast } from '@/components/ui/use-toast';
import {
  HouseholdTestProvider,
  makeHouseholdValue,
  TEST_HOUSEHOLDS,
} from '@/test/household';
import type { Household } from '@/types/households';
import { InvitePage } from './InvitePage';

vi.mock('@/components/ui/use-toast', async (importOriginal) => {
  const actual = await importOriginal<typeof UseToastModule>();
  return { ...actual, toast: vi.fn() };
});

const accept = vi.fn();
let acceptPending = false;
vi.mock('@/hooks/useHouseholdInvites', () => ({
  useAcceptInvite: () => ({ mutateAsync: accept, isPending: acceptPending }),
}));

const [, family] = TEST_HOUSEHOLDS as [Household, Household];
const SHARED: Household = {
  ...family,
  id: 'hh-9',
  name: 'Shared',
};
const toastTitles = (): unknown[] =>
  vi.mocked(toast).mock.calls.map((c) => c[0].title);

function renderPage(
  opts: {
    status?: 'loading' | 'ready';
    listLoaded?: Promise<void>;
  } = {}
): {
  setActive: ReturnType<typeof vi.fn>;
  refetch: ReturnType<typeof vi.fn>;
} {
  const client = new QueryClient();
  client.setQueryData(['households'], TEST_HOUSEHOLDS);
  const setActive = vi.fn();
  const refetch = vi.fn(async () => {
    await opts.listLoaded;
    client.setQueryData(['households'], [...TEST_HOUSEHOLDS, SHARED]);
  });
  const wrap = (children: ReactNode): React.JSX.Element => (
    <QueryClientProvider client={client}>
      <HouseholdTestProvider
        value={makeHouseholdValue({
          setActiveHouseholdId: setActive,
          refetch,
          ...(opts.status === 'loading'
            ? { status: 'loading', households: [], activeHousehold: null }
            : {}),
        })}
      >
        {children}
      </HouseholdTestProvider>
    </QueryClientProvider>
  );
  render(
    wrap(
      <MemoryRouter initialEntries={['/invite/t1']}>
        <Routes>
          <Route path="/invite/:token" element={<InvitePage />} />
          <Route path="/households" element={<p>budgets-page</p>} />
        </Routes>
      </MemoryRouter>
    )
  );
  return { setActive, refetch };
}

const acceptButton = (): HTMLElement =>
  screen.getByRole('button', { name: 'Accept invite' });

describe('InvitePage', () => {
  beforeEach(() => {
    vi.mocked(toast).mockReset();
    accept.mockReset().mockResolvedValue(undefined);
    acceptPending = false;
  });

  it('does nothing until Accept is clicked', () => {
    renderPage();
    expect(
      screen.getByRole('heading', { name: 'Join a shared budget' })
    ).toBeInTheDocument();
    expect(accept).not.toHaveBeenCalled();
  });

  it('accepting switches to the new budget', async () => {
    const { setActive } = renderPage();
    await userEvent.click(acceptButton());
    expect(await screen.findByText('budgets-page')).toBeInTheDocument();
    expect(accept).toHaveBeenCalledWith('t1');
    expect(setActive).toHaveBeenCalledWith('hh-9');
    expect(toastTitles()).toContain('You joined “Shared”');
  });

  it('Accept stays disabled after the join while the budgets reload', async () => {
    let loaded = (): void => undefined;
    const listLoaded = new Promise<void>((resolve) => {
      loaded = resolve;
    });
    renderPage({ listLoaded });
    await userEvent.click(acceptButton());
    await waitFor(() => expect(accept).toHaveBeenCalledTimes(1));
    expect(acceptButton()).toBeDisabled();
    await userEvent.click(acceptButton());
    expect(accept).toHaveBeenCalledTimes(1);
    loaded();
    expect(await screen.findByText('budgets-page')).toBeInTheDocument();
  });

  it('Accept waits for the budget list to load', () => {
    renderPage({ status: 'loading' });
    expect(acceptButton()).toBeDisabled();
  });

  it('Accept is disabled while pending', () => {
    acceptPending = true;
    renderPage();
    expect(
      screen.getByRole('button', { name: /Accept invite|Joining/ })
    ).toBeDisabled();
  });

  it.each([
    [
      new ApiError(410, { reason: 'not_found' }),
      'This invite link is not valid.',
    ],
    [
      new ApiError(410, { reason: 'revoked' }),
      'The owner revoked this invite.',
    ],
    [
      new ApiError(410, { reason: 'expired' }),
      'This invite has expired. Ask the owner for a new one.',
    ],
    [
      new ApiError(410, { reason: 'already_accepted' }),
      'This invite has already been used.',
    ],
    [
      new ApiError(410, { reason: 'household_deleted' }),
      'This budget no longer exists.',
    ],
    [
      new ApiError(403, { message: 'different email' }),
      'This invite was sent to a different email. Sign in with that email to accept it.',
    ],
    [
      new ApiError(403, { error: 'email_not_verified' }),
      "Your email isn't confirmed yet, so you can't join. Ask the owner for help.",
    ],
    [
      new ApiError(409, { reason: 'household_limit' }),
      'You already have 5 budgets. Leave one to join this one.',
    ],
    [
      new ApiError(409, { reason: 'already_member' }),
      "You're already in this budget.",
    ],
    [new ApiError(500, {}), "Couldn't accept the invite. Try again."],
  ])('explains %s', async (error, message) => {
    accept.mockRejectedValue(error);
    const { setActive } = renderPage();
    await userEvent.click(acceptButton());
    expect(await screen.findByRole('alert')).toHaveTextContent(message);
    expect(setActive).not.toHaveBeenCalled();
  });

  it('already a member links to budgets', async () => {
    accept.mockRejectedValue(new ApiError(409, { reason: 'already_member' }));
    renderPage();
    await userEvent.click(acceptButton());
    expect(
      await screen.findByRole('link', { name: 'Go to budgets' })
    ).toHaveAttribute('href', '/households');
  });

  it('a final refusal hides Accept', async () => {
    accept.mockRejectedValue(new ApiError(410, { reason: 'expired' }));
    renderPage();
    await userEvent.click(acceptButton());
    await screen.findByRole('alert');
    expect(screen.queryByRole('button', { name: 'Accept invite' })).toBeNull();
  });

  it('an unknown failure keeps Accept for a retry', async () => {
    accept.mockRejectedValue(new ApiError(500, {}));
    renderPage();
    await userEvent.click(acceptButton());
    await screen.findByRole('alert');
    expect(acceptButton()).toBeEnabled();
  });
});
