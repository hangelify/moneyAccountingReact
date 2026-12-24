import '@/i18n';
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type * as UseToastModule from '@/components/ui/use-toast';
import { ApiError } from '@/auth/apiError';
import { toast } from '@/components/ui/use-toast';
import { TEST_HOUSEHOLDS } from '@/test/household';
import type { Household, Invite } from '@/types/households';
import { InvitesSection } from './InvitesSection';

vi.mock('@/components/ui/use-toast', async (importOriginal) => {
  const actual = await importOriginal<typeof UseToastModule>();
  return { ...actual, toast: vi.fn() };
});

const create = vi.fn();
const revoke = vi.fn();
let invites: Invite[] = [];
vi.mock('@/hooks/useHouseholdInvites', () => ({
  useInvites: () => ({
    data: invites,
    isPending: false,
    isError: false,
    refetch: vi.fn(),
  }),
  useCreateInvite: () => ({ mutateAsync: create, isPending: false }),
  useRevokeInvite: () => ({ mutateAsync: revoke, isPending: false }),
}));

const [owner] = TEST_HOUSEHOLDS as [Household];
const LINK = 'https://x/invite/t';
const FUTURE = '2999-01-01T00:00:00Z';
const PAST = '2000-01-01T00:00:00Z';
const invite = (
  id: string,
  invitee_email: string,
  status: Invite['status'],
  expires_at = FUTURE
): Invite => ({
  id,
  invitee_email,
  status,
  expires_at,
  created_at: '2026-12-10T00:00:00Z',
});
const toastTitles = (): unknown[] =>
  vi.mocked(toast).mock.calls.map((c) => c[0].title);
const originalClipboard = navigator.clipboard;

async function invite_(email: string): Promise<void> {
  await userEvent.type(screen.getByLabelText('Email'), email);
  await userEvent.click(screen.getByRole('button', { name: 'Invite' }));
}

describe('InvitesSection', () => {
  beforeEach(() => {
    vi.mocked(toast).mockReset();
    create.mockReset().mockResolvedValue({
      token: 't',
      invite_url: LINK,
      expires_at: FUTURE,
    });
    revoke.mockReset().mockResolvedValue(undefined);
    invites = [];
  });
  afterEach(() => {
    Object.defineProperty(navigator, 'clipboard', {
      value: originalClipboard,
      configurable: true,
    });
  });

  it('creates an invite and shows its link', async () => {
    render(<InvitesSection household={owner} />);
    await invite_('anna@mail.ru');
    await waitFor(() => expect(create).toHaveBeenCalledWith('anna@mail.ru'));
    expect(await screen.findByLabelText('Invite link')).toHaveValue(LINK);
    expect(screen.getByLabelText('Email')).toHaveValue('');
  });

  it('rejects an invalid email without calling the API', async () => {
    render(<InvitesSection household={owner} />);
    await invite_('not-an-email');
    await waitFor(() =>
      expect(screen.getByLabelText('Email')).toHaveAttribute(
        'aria-invalid',
        'true'
      )
    );
    expect(create).not.toHaveBeenCalled();
  });

  it('too many invites is explained under the field', async () => {
    create.mockRejectedValue(new ApiError(409, {}));
    render(<InvitesSection household={owner} />);
    await invite_('anna@mail.ru');
    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Too many open invites. Revoke one first.'
    );
  });

  it('other create failures toast', async () => {
    create.mockRejectedValue(new ApiError(500, {}));
    render(<InvitesSection household={owner} />);
    await invite_('anna@mail.ru');
    await waitFor(() =>
      expect(toastTitles()).toContain("Couldn't create the invite")
    );
  });

  it('copy uses the clipboard', async () => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    render(<InvitesSection household={owner} />);
    await invite_('anna@mail.ru');
    await screen.findByLabelText('Invite link');
    Object.defineProperty(navigator, 'clipboard', {
      value: { writeText },
      configurable: true,
    });
    await userEvent.click(screen.getByRole('button', { name: 'Copy' }));
    await waitFor(() => expect(writeText).toHaveBeenCalledWith(LINK));
    expect(toastTitles()).toContain('Link copied');
  });

  it('copy without a clipboard selects the link', async () => {
    render(<InvitesSection household={owner} />);
    await invite_('anna@mail.ru');
    const field = await screen.findByLabelText('Invite link');
    Object.defineProperty(navigator, 'clipboard', {
      value: undefined,
      configurable: true,
    });
    await userEvent.click(screen.getByRole('button', { name: 'Copy' }));
    await waitFor(() =>
      expect(toastTitles()).toContain('Select the link and copy it')
    );
    expect(document.activeElement).toBe(field);
  });

  it('lists invites with status and Revoke only for open ones', () => {
    invites = [
      invite('i-1', 'a@x.y', 'pending'),
      invite('i-2', 'b@x.y', 'accepted'),
      invite('i-3', 'c@x.y', 'revoked'),
      invite('i-4', 'd@x.y', 'pending', PAST),
    ];
    render(<InvitesSection household={owner} />);
    const rows = within(
      screen.getByRole('list', { name: 'Invites' })
    ).getAllByRole('listitem');
    expect(rows[0]).toHaveTextContent('Pending');
    expect(screen.getByText('Pending')).toHaveClass(
      'rounded-full',
      'bg-secondary'
    );
    expect(rows[1]).toHaveTextContent('Accepted');
    expect(rows[2]).toHaveTextContent('Revoked');
    expect(rows[3]).toHaveTextContent('Expired');
    expect(screen.getAllByRole('button', { name: /^Revoke invite/ })).toEqual([
      screen.getByRole('button', { name: 'Revoke invite for a@x.y' }),
    ]);
  });

  it('shows an empty state', () => {
    render(<InvitesSection household={owner} />);
    expect(screen.getByText('No invites yet')).toBeInTheDocument();
  });

  it('revoke asks first', async () => {
    invites = [invite('i-1', 'a@x.y', 'pending')];
    render(<InvitesSection household={owner} />);
    await userEvent.click(
      screen.getByRole('button', { name: 'Revoke invite for a@x.y' })
    );
    const dialog = await screen.findByRole('dialog');
    expect(dialog).toHaveTextContent('Revoke the invite for a@x.y?');
    expect(revoke).not.toHaveBeenCalled();
    await userEvent.click(
      within(dialog).getByRole('button', { name: 'Revoke' })
    );
    await waitFor(() => expect(revoke).toHaveBeenCalledWith('i-1'));
    expect(toastTitles()).toContain('Invite revoked');
  });
});
