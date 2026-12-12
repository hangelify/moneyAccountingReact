import '@/i18n';
import { afterEach, beforeEach, describe, it, expect, vi } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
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
  target: LimitTarget = FOOD
): {
  onDone: ReturnType<typeof vi.fn>;
} {
  const onDone = vi.fn();
  render(
    <LimitForm
      hid="hh-1"
      target={target}
      current={current}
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

  it('warns which months lose the limit when a monthly limit becomes quarterly', async () => {
    renderForm(makeLimit());
    await userEvent.selectOptions(period(), 'QUARTERLY');
    expect(
      screen.getByText(
        /October 2026 and November 2026 will be left without a monthly limit/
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
      'Categories of this group have limits. Remove them first.'
    );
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
      'The limit is set on the group.'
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
