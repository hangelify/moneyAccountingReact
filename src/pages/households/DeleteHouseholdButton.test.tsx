import '@/i18n';
import type * as UseToastModule from '@/components/ui/use-toast';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { ApiError } from '@/auth/apiError';
import { toast } from '@/components/ui/use-toast';
import {
  HouseholdTestProvider,
  TEST_HOUSEHOLDS,
  makeHouseholdValue,
} from '@/test/household';
import type { Household, HouseholdMember } from '@/types/households';
import { DeleteHouseholdButton } from './DeleteHouseholdButton';

const remove = vi.fn();
vi.mock('@/hooks/useHouseholdMutations', () => ({
  useDeleteHousehold: () => ({ mutateAsync: remove, isPending: false }),
}));
const detail = vi.fn<(hid: string, enabled: boolean) => unknown>();
vi.mock('@/hooks/useHouseholdDetail', () => ({
  useHouseholdDetail: (hid: string, enabled: boolean) => detail(hid, enabled),
}));
const JANE: HouseholdMember = {
  user_id: 'u2',
  email: 'jane@example.com',
  first_name: 'Jane',
  last_name: 'Doe',
  role: 'member',
  joined_at: '2026-12-01T00:00:00.000Z',
};
const OWNER: HouseholdMember = {
  ...JANE,
  user_id: 'u1',
  first_name: 'Olga',
  role: 'owner',
};
const loaded = { data: { members: [OWNER, JANE] }, isPending: false };
vi.mock('@/components/ui/use-toast', async (importOriginal) => {
  const actual = await importOriginal<typeof UseToastModule>();
  return { ...actual, toast: vi.fn() };
});

const [owner] = TEST_HOUSEHOLDS as [Household];
const conflict = (reason: string): ApiError =>
  new ApiError(409, { reason }, {}, 'Conflict');

function renderButton(h: Household = owner, list = TEST_HOUSEHOLDS): void {
  render(
    <HouseholdTestProvider value={makeHouseholdValue({ households: list })}>
      <DeleteHouseholdButton household={h} />
    </HouseholdTestProvider>
  );
}

const open = (): Promise<void> =>
  userEvent.click(screen.getByRole('button', { name: 'Delete budget' }));
const confirm = (): Promise<void> =>
  userEvent.click(screen.getByRole('button', { name: 'Delete' }));

describe('DeleteHouseholdButton', () => {
  beforeEach(() => {
    remove.mockReset().mockResolvedValue({
      outcome: 'deleted',
      transferred_to: null,
      copies: [],
    });
    detail.mockReset().mockReturnValue({ data: undefined, isPending: true });
    vi.mocked(toast).mockReset();
  });

  it('confirmation mentions the bill count', async () => {
    renderButton();
    await open();
    expect(screen.getByText('Delete “Personal”?')).toBeInTheDocument();
    expect(
      screen.getByText("It has 12 bills. This can't be undone.")
    ).toBeInTheDocument();
  });

  it('omits it at zero', async () => {
    renderButton({ ...owner, bill_count: 0 });
    await open();
    expect(screen.getByText("This can't be undone.")).toBeInTheDocument();
  });

  it.each([
    ['only budget', owner, [owner], "You can't delete your only budget"],
  ])('disabled for %s, with a hint', async (_n, h, list, hint) => {
    renderButton(h, list);
    const button = screen.getByRole('button', { name: 'Delete budget' });
    expect(button).toBeDisabled();
    const wrapper = button.parentElement;
    if (!wrapper) throw new Error('no wrapper');
    await userEvent.hover(wrapper);
    expect(await screen.findByRole('tooltip', { name: hint })).toBeVisible();
  });

  it.each([
    [
      new ApiError(403, null, {}, 'Forbidden'),
      'Only the owner can delete this budget',
    ],
    [new Error('boom'), "Couldn't delete the budget"],
  ])('%# shows its failure text', async (error, text) => {
    remove.mockRejectedValue(error);
    renderButton();
    await open();
    await confirm();
    await waitFor(() =>
      expect(toast).toHaveBeenCalledWith(
        expect.objectContaining({ variant: 'destructive', title: text })
      )
    );
  });
  it.each([['last_household', "You can't delete your only budget"]])(
    '409 %s shows its text',
    async (reason, text) => {
      remove.mockRejectedValue(conflict(reason));
      renderButton();
      await open();
      await confirm();
      await waitFor(() =>
        expect(toast).toHaveBeenCalledWith(
          expect.objectContaining({ variant: 'destructive', title: text })
        )
      );
    }
  );

  it('enabled with other members', () => {
    renderButton({ ...owner, member_count: 3 });
    expect(screen.getByRole('button', { name: 'Delete budget' })).toBeEnabled();
  });

  it('one other member: names them and offers to hand over', async () => {
    detail.mockReturnValue(loaded);
    renderButton({ ...owner, member_count: 2 });
    await open();
    expect(detail).toHaveBeenLastCalledWith('hh-1', true);
    expect(
      screen.getByText(
        '“Personal” will go to Jane Doe with all bills and limits, and you will leave it.'
      )
    ).toBeInTheDocument();
    expect(
      screen.getByRole('button', { name: 'Hand over and leave' })
    ).toBeEnabled();
  });

  it('one other member, loading: confirm disabled', async () => {
    renderButton({ ...owner, member_count: 2 });
    await open();
    expect(
      screen.getByRole('button', { name: 'Hand over and leave' })
    ).toBeDisabled();
  });

  it('one other member, failed: says the other member and still deletes', async () => {
    detail.mockReturnValue({ data: undefined, isPending: false });
    renderButton({ ...owner, member_count: 2 });
    await open();
    expect(
      screen.getByText(
        '“Personal” will go to the other member with all bills and limits, and you will leave it.'
      )
    ).toBeInTheDocument();
    await userEvent.click(
      screen.getByRole('button', { name: 'Hand over and leave' })
    );
    await waitFor(() => expect(remove).toHaveBeenCalledWith('hh-1'));
  });

  it.each([1, 3])(
    'does not load members with %s member(s)',
    async (member_count) => {
      renderButton({ ...owner, member_count });
      await open();
      expect(detail).not.toHaveBeenCalledWith('hh-1', true);
    }
  );

  it('two or more others: copies text', async () => {
    renderButton({ ...owner, member_count: 3 });
    await open();
    expect(
      screen.getByText(
        "Each of the 2 other members gets their own copy with all bills and limits. For you the budget is deleted. This can't be undone."
      )
    ).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Delete' })).toBeEnabled();
  });

  it.each([
    [
      'deleted',
      1,
      { outcome: 'deleted', transferred_to: null, copies: [] },
      'Budget deleted',
    ],
    ['already gone', 1, null, 'Budget deleted'],
    [
      'transferred',
      2,
      { outcome: 'transferred', transferred_to: 'u2', copies: [] },
      'Budget handed over to Jane Doe',
    ],
    [
      'copied',
      3,
      {
        outcome: 'copied',
        transferred_to: null,
        copies: [
          { user_id: 'u2', household_id: 'hh-8' },
          { user_id: 'u3', household_id: 'hh-9' },
        ],
      },
      'Budget deleted. 2 members got their own copy',
    ],
  ])('%s: toasts the result', async (_n, member_count, result, title) => {
    detail.mockReturnValue(loaded);
    remove.mockResolvedValue(result);
    renderButton({ ...owner, member_count });
    await open();
    await userEvent.click(
      screen.getByRole('button', {
        name: member_count === 2 ? 'Hand over and leave' : 'Delete',
      })
    );
    await waitFor(() =>
      expect(toast).toHaveBeenCalledWith({ variant: 'success', title })
    );
  });

  it('deleting calls the mutation with the hid and only toasts success', async () => {
    renderButton();
    await open();
    await confirm();
    await waitFor(() => expect(remove).toHaveBeenCalledWith('hh-1'));
    await waitFor(() =>
      expect(toast).toHaveBeenCalledWith(
        expect.objectContaining({ title: 'Budget deleted' })
      )
    );
    expect(toast).toHaveBeenCalledTimes(1);
    expect(toast).not.toHaveBeenCalledWith(
      expect.objectContaining({ variant: 'destructive' })
    );
  });
});
