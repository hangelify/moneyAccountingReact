import '@/i18n';
import { afterEach, beforeEach, describe, it, expect, vi } from 'vitest';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { ApiError } from '@/auth/apiError';
import { toast } from '@/components/ui/use-toast';
import type * as UseToastModule from '@/components/ui/use-toast';
import { useSaveLimit } from '@/hooks/useCategoryLimits';
import type { LimitTarget, SpendingLimit } from '@/types/categoryLimits';
import { LimitForm } from './LimitForm';
import { makeLimit } from './testLimits';

vi.mock('@/components/ui/use-toast', async (importOriginal) => {
  const actual = await importOriginal<typeof UseToastModule>();
  return { ...actual, toast: vi.fn() };
});

const mutateAsync = vi.fn();
const refresh = vi.fn();
let isPending = false;

vi.mock('@/hooks/useCategoryLimits', () => ({
  useSaveLimit: vi.fn(() => ({ mutateAsync, isPending })),
  useRefreshCategoryLimits: () => refresh,
}));

const FOOD: LimitTarget = { type: 'category', id: 'c1', name: 'Food' };

function renderForm(
  current: SpendingLimit | null = null,
  target: LimitTarget = FOOD,
  past: SpendingLimit[] = []
): {
  onDone: ReturnType<typeof vi.fn>;
} {
  const onDone = vi.fn();
  render(
    <LimitForm
      hid="hh-1"
      target={target}
      current={current}
      past={past}
      currency="EUR"
      onDone={onDone}
    />
  );
  return { onDone };
}

const amount = (): HTMLElement => screen.getByLabelText('Amount');
const period = (): HTMLElement => screen.getByLabelText('Period');
const save = (): HTMLElement => screen.getByRole('button', { name: 'Save' });
const cancel = (): HTMLElement =>
  screen.getByRole('button', { name: 'Cancel' });

describe('LimitForm', () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date('2026-11-18T10:00:00Z'));
    mutateAsync.mockReset().mockResolvedValue(makeLimit());
    refresh.mockReset();
    isPending = false;
    vi.mocked(useSaveLimit).mockClear();
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  it('shows from which period a new limit applies, following the period', async () => {
    renderForm();
    expect(
      screen.getByText(
        /Applies from November 2026\. Past periods don't change\./
      )
    ).toBeInTheDocument();
    await userEvent.selectOptions(period(), 'QUARTERLY');
    expect(screen.getByText(/Applies from Q4 2026/)).toBeInTheDocument();
  });

  it('says where the balance goes when the type changes', async () => {
    renderForm(makeLimit({ effective_from: '2026-01-01' }));
    await userEvent.selectOptions(period(), 'QUARTERLY');
    expect(
      screen.getByText(/The September 2026 balance carries over to Q4 2026\./)
    ).toBeInTheDocument();
  });

  it('warns about no month when the limit started in this one', async () => {
    renderForm(makeLimit());
    await userEvent.selectOptions(period(), 'QUARTERLY');
    expect(screen.getByText(/Applies from Q4 2026/)).toBeInTheDocument();
    expect(screen.queryByText(/will be left/)).not.toBeInTheDocument();
  });

  it('warns which months of a past version lose the limit', async () => {
    const past = makeLimit({
      effective_from: '2026-01-01',
      effective_to: '2026-11-01',
    });
    renderForm(makeLimit(), FOOD, [past]);
    await userEvent.selectOptions(period(), 'YEARLY');
    expect(
      screen.getByText(
        / January 2026 to October 2026 will be left without a monthly limit\./
      )
    ).toBeInTheDocument();
  });

  it('names the months on both sides of a gap apart', async () => {
    const past = makeLimit({
      effective_from: '2026-01-01',
      effective_to: '2026-04-01',
    });
    renderForm(makeLimit({ effective_from: '2026-09-01' }), FOOD, [past]);
    await userEvent.selectOptions(period(), 'YEARLY');
    expect(
      screen.getByText(
        / January 2026 to March 2026, September 2026 and October 2026 will be left/
      )
    ).toBeInTheDocument();
  });

  it('keeps Save disabled until an open limit changes', async () => {
    renderForm(makeLimit());
    expect(save()).toBeDisabled();
    await userEvent.clear(amount());
    await userEvent.type(amount(), '450');
    expect(save()).toBeEnabled();
  });

  it('POSTs a new limit', async () => {
    const { onDone } = renderForm();
    await userEvent.type(amount(), '400');
    await userEvent.click(save());
    expect(mutateAsync).toHaveBeenCalledWith({
      target: FOOD,
      hasOpenLimit: false,
      body: { period_type: 'MONTHLY', amount: 400 },
    });
    expect(onDone).toHaveBeenCalledWith(true);
  });

  it('POSTs a new limit of a group', async () => {
    const target: LimitTarget = { type: 'group', id: 'g1', name: 'Groceries' };
    renderForm(null, target);
    await userEvent.type(amount(), '400');
    await userEvent.click(save());
    expect(mutateAsync).toHaveBeenCalledWith({
      target,
      hasOpenLimit: false,
      body: { period_type: 'MONTHLY', amount: 400 },
    });
  });

  it('POSTs over an ending limit and PUTs over an open one', async () => {
    renderForm(makeLimit({ effective_to: '2026-12-01' }));
    await userEvent.click(save());
    expect(mutateAsync).toHaveBeenLastCalledWith(
      expect.objectContaining({ hasOpenLimit: false })
    );
  });

  it('PUTs a changed open limit', async () => {
    renderForm(makeLimit());
    await userEvent.clear(amount());
    await userEvent.type(amount(), '12,5');
    await userEvent.click(save());
    expect(mutateAsync).toHaveBeenCalledWith({
      target: FOOD,
      hasOpenLimit: true,
      body: { period_type: 'MONTHLY', amount: 12.5 },
    });
  });

  it('disables Save while saving so a double click sends one request', () => {
    isPending = true;
    renderForm();
    expect(screen.getByRole('button', { name: /Saving/ })).toBeDisabled();
  });

  it('sends one request when Save is clicked twice quickly', async () => {
    mutateAsync.mockReturnValue(new Promise(() => undefined));
    renderForm();
    await userEvent.type(amount(), '400');
    await userEvent.dblClick(save());
    expect(mutateAsync).toHaveBeenCalledTimes(1);
  });

  it('keeps the form and refreshes the list on 409', async () => {
    mutateAsync.mockRejectedValue(new ApiError(409, {}));
    const { onDone } = renderForm();
    await userEvent.type(amount(), '400');
    await userEvent.click(save());
    expect(
      await screen.findByText(
        'This category already has a limit — the list was refreshed.'
      )
    ).toBeInTheDocument();
    expect(refresh).toHaveBeenCalledWith(false);
    expect(onDone).not.toHaveBeenCalled();
  });

  it('closes and refreshes categories too on 404', async () => {
    mutateAsync.mockRejectedValue(new ApiError(404, {}));
    const { onDone } = renderForm(makeLimit());
    await userEvent.clear(amount());
    await userEvent.type(amount(), '450');
    await userEvent.click(save());
    await waitFor(() => expect(onDone).toHaveBeenCalledWith(false));
    expect(toast).toHaveBeenCalledWith(
      expect.objectContaining({
        title:
          'The category was deleted or the limit no longer exists — the list was refreshed.',
      })
    );
    expect(refresh).toHaveBeenCalledWith(true);
    expect(onDone).toHaveBeenCalledWith(false);
  });

  const GROUP: LimitTarget = { type: 'group', id: 'g1', name: 'Groceries' };

  it("says the group's categories have limits on 409", async () => {
    mutateAsync.mockRejectedValue(
      new ApiError(409, {
        reason: 'group_has_category_limits',
        conflicts: [],
      })
    );
    const { onDone } = renderForm(null, GROUP);
    await userEvent.type(amount(), '400');
    await userEvent.click(save());
    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Categories of this group have limits, including removed ones that apply until the end of their period. The list was refreshed.'
    );
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(refresh).toHaveBeenCalledWith(false);
    expect(onDone).not.toHaveBeenCalled();
  });

  it('says the limit is on the group on 409', async () => {
    mutateAsync.mockRejectedValue(
      new ApiError(409, { reason: 'category_in_limited_group' })
    );
    renderForm();
    await userEvent.type(amount(), '400');
    await userEvent.click(save());
    expect(await screen.findByRole('alert')).toHaveTextContent(
      'The group has a limit, maybe a removed one that applies until the end of its period. The list was refreshed.'
    );
  });

  it('says the group already has a limit on a plain 409', async () => {
    mutateAsync.mockRejectedValue(new ApiError(409, {}));
    renderForm(null, GROUP);
    await userEvent.type(amount(), '400');
    await userEvent.click(save());
    expect(await screen.findByRole('alert')).toHaveTextContent(
      'This group already has a limit — the list was refreshed.'
    );
  });

  describe('replacing the limits in the way', () => {
    const BREAD = {
      id: 'l2',
      amount: 300,
      currency: 'EUR',
      period_type: 'MONTHLY',
      effective_to: null,
      target: { type: 'category', id: 'c2', name: 'Bread' },
    };
    const MILK = {
      id: 'l3',
      amount: 50,
      currency: 'EUR',
      period_type: 'YEARLY',
      effective_to: '2027-01-01',
      target: { type: 'category', id: 'c3', name: 'Milk' },
    };
    const FISH = {
      ...BREAD,
      id: 'l4',
      target: { type: 'category', id: 'c4', name: 'Fish' },
    };
    const GROUP_LIMIT = {
      ...BREAD,
      id: 'g9',
      target: { type: 'group', id: 'g1', name: 'Groceries' },
    };
    const refusal = (reason: string, ...conflicts: unknown[]): ApiError =>
      new ApiError(409, { reason, conflicts });
    const dialog = (): HTMLElement => screen.getByRole('dialog');
    const replace = (): Promise<void> =>
      userEvent.click(
        within(dialog()).getByRole('button', { name: 'Replace' })
      );

    async function saveGroup(): Promise<{ onDone: ReturnType<typeof vi.fn> }> {
      const result = renderForm(null, GROUP);
      await userEvent.type(amount(), '400');
      await userEvent.click(save());
      await screen.findByRole('dialog');
      return result;
    }

    it("asks to replace the categories' limits of a group on 409", async () => {
      mutateAsync.mockRejectedValue(
        refusal('group_has_category_limits', BREAD, MILK)
      );
      await saveGroup();
      expect(
        within(dialog()).getByText(
          'Replace the limits of the categories of “Groceries”?'
        )
      ).toBeInTheDocument();
      expect(
        within(dialog()).getByText('Bread: €300.00 / month')
      ).toBeInTheDocument();
      expect(
        within(dialog()).getByText(
          'Milk: €50.00 / year, removed, applies until January 1, 2027'
        )
      ).toBeInTheDocument();
      expect(dialog()).toHaveAccessibleDescription(
        "Their limits end now. Their history from the start of the new limit's current period is deleted — for a yearly limit, this year's."
      );
      expect(screen.queryByRole('alert')).not.toBeInTheDocument();
      expect(refresh).toHaveBeenCalledWith(false);
    });

    it('lists a past version as history, not as removed', async () => {
      const past = {
        ...BREAD,
        id: 'l0',
        amount: 80,
        effective_to: '2026-03-01',
      };
      mutateAsync.mockRejectedValue(
        refusal('group_has_category_limits', past, BREAD)
      );
      await saveGroup();
      expect(
        within(dialog()).getByText(
          'Bread: €80.00 / month, until March 1, 2026 (history)'
        )
      ).toBeInTheDocument();
      expect(within(dialog()).queryByText(/removed/)).not.toBeInTheDocument();
    });

    it("asks to replace the group's limit on 409", async () => {
      mutateAsync.mockRejectedValue(
        refusal('category_in_limited_group', GROUP_LIMIT)
      );
      renderForm();
      await userEvent.type(amount(), '400');
      await userEvent.click(save());
      await screen.findByRole('dialog');
      expect(
        within(dialog()).getByText(
          'Replace the limit of the group “Groceries”?'
        )
      ).toBeInTheDocument();
      expect(dialog()).toHaveAccessibleDescription(
        "The whole group loses its limit, so its other categories are left without one. Its history from the start of the new limit's current period is deleted."
      );
    });

    it('repeats the save with the ids of the limits in the way', async () => {
      mutateAsync
        .mockRejectedValueOnce(
          refusal('group_has_category_limits', BREAD, MILK)
        )
        .mockResolvedValueOnce(makeLimit());
      const { onDone } = await saveGroup();
      await replace();
      await waitFor(() => expect(onDone).toHaveBeenCalledWith(true));
      expect(mutateAsync).toHaveBeenLastCalledWith({
        target: GROUP,
        hasOpenLimit: false,
        body: { amount: 400, period_type: 'MONTHLY' },
        replaceLimitIds: ['l2', 'l3'],
      });
    });

    it('shows the fresh list and says it changed on a second 409', async () => {
      mutateAsync
        .mockRejectedValueOnce(refusal('group_has_category_limits', BREAD))
        .mockRejectedValueOnce(
          refusal('group_has_category_limits', BREAD, FISH)
        )
        .mockResolvedValueOnce(makeLimit());
      const { onDone } = await saveGroup();
      await replace();
      expect(
        await within(dialog()).findByText('Fish: €300.00 / month')
      ).toBeInTheDocument();
      expect(dialog()).toHaveAccessibleDescription(
        /^The limits have just changed\. Please check them again\. /
      );
      expect(onDone).not.toHaveBeenCalled();
      await replace();
      await waitFor(() => expect(onDone).toHaveBeenCalledWith(true));
      expect(mutateAsync).toHaveBeenLastCalledWith(
        expect.objectContaining({ replaceLimitIds: ['l2', 'l4'] })
      );
    });

    it('Esc closes only the dialog', async () => {
      mutateAsync.mockRejectedValue(
        refusal('group_has_category_limits', BREAD)
      );
      const { onDone } = await saveGroup();
      await userEvent.keyboard('{Escape}');
      await waitFor(() =>
        expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
      );
      expect(onDone).not.toHaveBeenCalled();
      expect(amount()).toHaveValue('400');
    });

    it('cancel keeps the form and its values', async () => {
      mutateAsync.mockRejectedValue(
        refusal('group_has_category_limits', BREAD)
      );
      const { onDone } = await saveGroup();
      await userEvent.click(
        within(dialog()).getByRole('button', { name: 'Cancel' })
      );
      await waitFor(() =>
        expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
      );
      expect(amount()).toHaveValue('400');
      expect(mutateAsync).toHaveBeenCalledTimes(1);
      expect(onDone).not.toHaveBeenCalled();
    });
  });

  it('says the group is gone on 404', async () => {
    mutateAsync.mockRejectedValue(new ApiError(404, {}));
    const { onDone } = renderForm(null, GROUP);
    await userEvent.type(amount(), '400');
    await userEvent.click(save());
    await waitFor(() => expect(onDone).toHaveBeenCalledWith(false));
    expect(toast).toHaveBeenCalledWith(
      expect.objectContaining({
        title:
          'The group was deleted or the limit no longer exists — the list was refreshed.',
      })
    );
    expect(onDone).toHaveBeenCalledWith(false);
  });

  it('shows the validation error under the amount', async () => {
    renderForm();
    await userEvent.type(amount(), '0');
    await userEvent.click(save());
    expect(
      await screen.findByText('Amount must be greater than 0')
    ).toBeInTheDocument();
    expect(mutateAsync).not.toHaveBeenCalled();
  });

  it('makes Save and Cancel as tall as the fields', () => {
    renderForm();
    expect(save()).toHaveClass('h-9');
    expect(cancel()).toHaveClass('h-9');
  });

  it('keeps Save and Cancel together, apart from the fields', () => {
    renderForm();
    const buttons = save().parentElement;
    expect(buttons).toContainElement(cancel());
    expect(buttons).not.toContainElement(amount());
  });

  it('keeps the buttons level with the amount when it shows an error', async () => {
    renderForm();
    await userEvent.type(amount(), '0');
    await userEvent.click(save());
    await screen.findByText('Amount must be greater than 0');
    const row = save().parentElement?.parentElement;
    expect(row).toHaveClass('items-start');
    expect(row).toContainElement(amount());
  });

  it('does not push the fields below the buttons', () => {
    renderForm();
    expect(amount().closest('[class*="space-y"]')).toHaveClass('space-y-0');
    expect(period().closest('[class*="space-y"]')).toHaveClass('space-y-0');
  });

  it('cancels on Escape', async () => {
    const { onDone } = renderForm();
    await userEvent.type(amount(), '{Escape}');
    expect(onDone).toHaveBeenCalledWith(false);
  });
});
