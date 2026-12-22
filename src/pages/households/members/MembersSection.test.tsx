import '@/i18n';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type * as UseToastModule from '@/components/ui/use-toast';
import { ApiError } from '@/auth/apiError';
import { toast } from '@/components/ui/use-toast';
import { TEST_HOUSEHOLDS } from '@/test/household';
import type { Household, HouseholdMember } from '@/types/households';
import { MembersSection } from './MembersSection';

vi.mock('@/components/ui/use-toast', async (importOriginal) => {
  const actual = await importOriginal<typeof UseToastModule>();
  return { ...actual, toast: vi.fn() };
});

let currentUserId = 'u-1';
vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({ user: { id: currentUserId } }),
}));

const remove = vi.fn();
const leave = vi.fn();
vi.mock('@/hooks/useHouseholdMutations', () => ({
  useRemoveMember: () => ({ mutateAsync: remove, isPending: false }),
  useLeaveHousehold: () => ({ mutateAsync: leave, isPending: false }),
}));

const member = (
  user_id: string,
  first_name: string,
  last_name: string | null,
  role: HouseholdMember['role'] = 'member'
): HouseholdMember => ({
  user_id,
  email: user_id === 'u-3' ? 'c@d.e' : `${user_id}@x.y`,
  first_name,
  last_name,
  role,
  joined_at: '2026-01-01T00:00:00Z',
});
const MEMBERS = [
  member('u-3', '', null),
  member('u-2', 'Anna', 'Smirnova'),
  member('u-1', 'Ivan', 'Petrov', 'owner'),
];
const refetch = vi.fn();
let detail: {
  data: { members: HouseholdMember[] } | undefined;
  isPending: boolean;
  isError: boolean;
  refetch: typeof refetch;
};
vi.mock('@/hooks/useHouseholdDetail', () => ({
  useHouseholdDetail: () => detail,
}));

const [owner, shared] = TEST_HOUSEHOLDS as [Household, Household];
const toastTitles = (): unknown[] =>
  vi.mocked(toast).mock.calls.map((c) => c[0].title);

function renderSection(h: Household, onLeft = vi.fn()): typeof onLeft {
  render(<MembersSection household={h} onLeft={onLeft} />);
  return onLeft;
}

describe('MembersSection', () => {
  beforeEach(() => {
    vi.mocked(toast).mockReset();
    remove.mockReset().mockResolvedValue(undefined);
    leave.mockReset().mockResolvedValue(undefined);
    refetch.mockReset();
    currentUserId = 'u-1';
    detail = {
      data: { members: MEMBERS },
      isPending: false,
      isError: false,
      refetch,
    };
  });

  it('owner sees everyone, owner first, and Remove only for others', () => {
    renderSection(owner);
    const rows = within(
      screen.getByRole('list', { name: 'Members' })
    ).getAllByRole('listitem');
    expect(rows.map((r) => r.textContent)).toEqual([
      expect.stringContaining('Ivan Petrov (you)'),
      expect.stringContaining('Anna Smirnova'),
      expect.stringContaining('c@d.e'),
    ]);
    expect(rows[0]).toHaveTextContent('Owner');
    expect(rows[1]).toHaveTextContent('Member');
    expect(
      screen.getByRole('button', { name: 'Remove Anna Smirnova' })
    ).toBeInTheDocument();
    expect(
      screen.getByRole('button', { name: 'Remove c@d.e' })
    ).toBeInTheDocument();
    expect(
      screen.queryByRole('button', { name: 'Remove Ivan Petrov' })
    ).toBeNull();
    expect(screen.queryByRole('button', { name: 'Leave budget' })).toBeNull();
  });

  it('member sees the list but no Remove, and can leave', () => {
    currentUserId = 'u-2';
    renderSection(shared);
    expect(screen.getByText(/Anna Smirnova \(you\)/)).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /^Remove/ })).toBeNull();
    expect(
      screen.getByRole('button', { name: 'Leave budget' })
    ).toBeInTheDocument();
  });

  it('remove asks first, then calls the API', async () => {
    renderSection(owner);
    await userEvent.click(
      screen.getByRole('button', { name: 'Remove Anna Smirnova' })
    );
    const dialog = await screen.findByRole('dialog');
    expect(dialog).toHaveTextContent('Remove Anna Smirnova from the budget?');
    expect(remove).not.toHaveBeenCalled();
    await userEvent.click(
      within(dialog).getByRole('button', { name: 'Remove' })
    );
    await waitFor(() => expect(remove).toHaveBeenCalledWith('u-2'));
    expect(toastTitles()).toContain('Anna Smirnova removed');
  });

  it('a failed remove says so', async () => {
    remove.mockRejectedValue(new ApiError(500, {}));
    renderSection(owner);
    await userEvent.click(
      screen.getByRole('button', { name: 'Remove Anna Smirnova' })
    );
    await userEvent.click(
      within(await screen.findByRole('dialog')).getByRole('button', {
        name: 'Remove',
      })
    );
    await waitFor(() =>
      expect(toastTitles()).toContain('Something went wrong. Try again.')
    );
  });

  it('leave asks first and calls onLeft', async () => {
    currentUserId = 'u-2';
    const onLeft = renderSection(shared);
    await userEvent.click(screen.getByRole('button', { name: 'Leave budget' }));
    const dialog = await screen.findByRole('dialog');
    expect(dialog).toHaveTextContent('Leave “Family Budget”?');
    await userEvent.click(
      within(dialog).getByRole('button', { name: 'Leave' })
    );
    await waitFor(() =>
      expect(leave).toHaveBeenCalledWith({ hid: 'hh-2', uid: 'u-2' })
    );
    expect(toastTitles()).toContain('You left “Family Budget”');
    await waitFor(() => expect(onLeft).toHaveBeenCalled());
  });

  it('leaving the only budget explains why', async () => {
    currentUserId = 'u-2';
    leave.mockRejectedValue(new ApiError(409, { reason: 'last_household' }));
    const onLeft = renderSection(shared);
    await userEvent.click(screen.getByRole('button', { name: 'Leave budget' }));
    await userEvent.click(
      within(await screen.findByRole('dialog')).getByRole('button', {
        name: 'Leave',
      })
    );
    await waitFor(() =>
      expect(toastTitles()).toContain("You can't leave your only budget")
    );
    expect(onLeft).not.toHaveBeenCalled();
  });

  it('load error offers a retry', async () => {
    detail = { data: undefined, isPending: false, isError: true, refetch };
    renderSection(owner);
    expect(screen.getByText("Couldn't load members")).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Try again' }));
    expect(refetch).toHaveBeenCalled();
  });
});
