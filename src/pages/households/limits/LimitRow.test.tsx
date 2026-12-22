import '@/i18n';
import { useState, type ReactElement } from 'react';
import { afterEach, beforeEach, describe, it, expect, vi } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { ApiError } from '@/auth/apiError';
import { toast } from '@/components/ui/use-toast';
import type * as UseToastModule from '@/components/ui/use-toast';
import { LimitRow } from './LimitRow';
import type { HistoryEntry } from './limitHistory';
import type { LimitRowModel } from './limitRows';
import { makeGroupLimit } from '@/test/groupLimit';
import { makeLimit } from './testLimits';

vi.mock('@/components/ui/use-toast', async (importOriginal) => {
  const actual = await importOriginal<typeof UseToastModule>();
  return { ...actual, toast: vi.fn() };
});

const saveMutate = vi.fn();
const removeMutate = vi.fn();
const refresh = vi.fn();

vi.mock('@/hooks/useCategoryLimits', () => ({
  useSaveLimit: () => ({ mutateAsync: saveMutate, isPending: false }),
  useRemoveLimit: () => ({
    mutateAsync: removeMutate,
    isPending: false,
  }),
  useRefreshCategoryLimits: () => refresh,
}));

const row = (overrides: Partial<LimitRowModel> = {}): LimitRowModel => ({
  target: { type: 'category', id: 'c1', name: 'Food' },
  limit: makeLimit({ amount: 400 }),
  state: 'active',
  otherCurrency: false,
  history: [],
  ruleHint: null,
  ...overrides,
});

const twoVersions: HistoryEntry[] = [
  {
    kind: 'version',
    from: '2026-11-01',
    lastMonth: null,
    limit: makeLimit({ amount: 400 }),
  },
  {
    kind: 'version',
    from: '2026-09-01',
    lastMonth: '2026-10-01',
    limit: makeLimit({ amount: 300 }),
  },
];

function renderRow(
  model: LimitRowModel,
  editing = false
): { onEdit: ReturnType<typeof vi.fn> } {
  const onEdit = vi.fn();
  render(
    <ul>
      <LimitRow
        hid="hh-1"
        row={model}
        currency="EUR"
        editing={editing}
        onEdit={onEdit}
        onDone={vi.fn()}
      />
    </ul>
  );
  return { onEdit };
}

describe('LimitRow', () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date('2026-11-18T10:00:00Z'));
    saveMutate.mockReset();
    removeMutate
      .mockReset()
      .mockResolvedValue(makeLimit({ effective_to: '2026-12-01' }));
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  it('shows a category without a limit with only Set', () => {
    renderRow(row({ limit: null, state: 'none' }));
    expect(screen.getByText('No limit')).toBeInTheDocument();
    expect(screen.getAllByRole('button')).toHaveLength(1);
    expect(
      screen.getByRole('button', { name: 'Set limit for Food' })
    ).toBeInTheDocument();
  });

  it('shows an active limit with Edit and Remove', async () => {
    const { onEdit } = renderRow(row());
    expect(screen.getByText('€400.00 / month')).toBeInTheDocument();
    await userEvent.click(
      screen.getByRole('button', { name: 'Edit limit for Food' })
    );
    expect(onEdit).toHaveBeenCalled();
    expect(
      screen.getByRole('button', { name: 'Remove limit for Food' })
    ).toBeInTheDocument();
  });

  it('shows until when an ending limit applies, with Set', () => {
    renderRow(
      row({
        limit: makeLimit({ amount: 400, effective_to: '2026-12-01' }),
        state: 'ending',
      })
    );
    expect(
      screen.getByText('€400.00 / month · until December 1, 2026')
    ).toBeInTheDocument();
    expect(screen.getAllByRole('button')).toHaveLength(1);
    expect(
      screen.getByRole('button', { name: 'Set limit for Food' })
    ).toBeInTheDocument();
  });

  it('notes the budget currency for a limit kept in another one', () => {
    renderRow(
      row({
        limit: makeLimit({ amount: 400, currency: 'USD' }),
        otherCurrency: true,
      })
    );
    expect(screen.getByText('$400.00 / month')).toBeInTheDocument();
    expect(screen.getByText('Changing it will use EUR')).toBeInTheDocument();
  });

  it('shows an archived category without actions', () => {
    renderRow(row({ state: 'archived' }));
    expect(screen.getByText('Archived')).toBeInTheDocument();
    expect(screen.queryAllByRole('button')).toHaveLength(0);
  });

  it("hints the group's limit and keeps Set enabled", () => {
    renderRow(
      row({
        target: { type: 'category', id: 'c2', name: 'Bread' },
        limit: null,
        state: 'none',
        ruleHint: { kind: 'group', name: 'Food', until: null },
      })
    );
    expect(
      screen.getByText('The limit is set on the group “Food”.')
    ).toBeInTheDocument();
    expect(
      screen.getByRole('button', { name: 'Set limit for Bread' })
    ).toBeEnabled();
  });

  it('says until when a removed group limit applies', () => {
    renderRow(
      row({
        limit: null,
        state: 'none',
        ruleHint: { kind: 'group', name: 'Food', until: '2027-01-01' },
      })
    );
    expect(
      screen.getByText(
        'The limit is set on the group “Food” until January 1, 2027.'
      )
    ).toBeInTheDocument();
  });

  it('names the categories with limits on a group', () => {
    renderRow(
      row({
        target: { type: 'group', id: 'g1', name: 'Food' },
        limit: null,
        state: 'none',
        ruleHint: { kind: 'categories', names: ['Bread', 'Milk'] },
      })
    );
    expect(
      screen.getByText('Categories with limits: Bread, Milk.')
    ).toBeInTheDocument();
  });

  it('hides the hint while editing', () => {
    renderRow(
      row({ ruleHint: { kind: 'categories', names: ['Bread'] } }),
      true
    );
    expect(
      screen.queryByText(/Categories with limits/)
    ).not.toBeInTheDocument();
  });

  it('renders the inline form while editing', () => {
    renderRow(row(), true);
    expect(screen.getByLabelText('Amount')).toHaveValue('400');
  });

  it('hides history while editing', () => {
    renderRow(row({ history: twoVersions }), true);
    expect(
      screen.queryByRole('button', { name: 'Limit history for Food' })
    ).not.toBeInTheDocument();
  });

  it('shows Limit no longer applies for an archived row without a limit', () => {
    renderRow(row({ limit: null, state: 'archived' }));
    expect(screen.getByText('Limit no longer applies')).toBeInTheDocument();
    expect(screen.queryByText('No limit')).not.toBeInTheDocument();
  });

  it('offers history on a row without a current limit', () => {
    renderRow(row({ limit: null, state: 'none', history: twoVersions }));
    expect(
      screen.getByRole('button', { name: 'Limit history for Food' })
    ).toBeInTheDocument();
  });

  it('offers a single past version on an archived row without a limit', () => {
    renderRow(
      row({
        limit: null,
        state: 'archived',
        history: twoVersions.slice(1),
      })
    );
    expect(
      screen.getByRole('button', { name: 'Limit history for Food' })
    ).toBeInTheDocument();
  });

  it('confirms removal with the date the limit ends', async () => {
    renderRow(row());
    await userEvent.click(
      screen.getByRole('button', { name: 'Remove limit for Food' })
    );
    const dialog = await screen.findByRole('dialog');
    expect(dialog).toHaveTextContent('December 1, 2026');
    await userEvent.click(screen.getByRole('button', { name: 'Remove' }));
    expect(removeMutate).toHaveBeenCalledWith({
      type: 'category',
      id: 'c1',
      name: 'Food',
    });
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('removes the limit of a group', async () => {
    const target = { type: 'group', id: 'g1', name: 'Groceries' } as const;
    renderRow(row({ target, limit: makeGroupLimit('g1') }));
    await userEvent.click(
      screen.getByRole('button', { name: 'Remove limit for Groceries' })
    );
    await userEvent.click(
      await screen.findByRole('button', { name: 'Remove' })
    );
    expect(removeMutate).toHaveBeenCalledWith(target);
  });

  it('refreshes the list when the limit was already removed (404)', async () => {
    removeMutate.mockRejectedValue(new ApiError(404, {}));
    renderRow(row());
    await userEvent.click(
      screen.getByRole('button', { name: 'Remove limit for Food' })
    );
    await userEvent.click(
      await screen.findByRole('button', { name: 'Remove' })
    );
    expect(refresh).toHaveBeenCalledWith(true);
  });

  it('warns in the form about the months of past versions', async () => {
    const past = makeLimit({
      effective_from: '2026-09-01',
      effective_to: '2026-11-01',
    });
    const history: HistoryEntry[] = [
      {
        kind: 'version',
        from: '2026-09-01',
        lastMonth: '2026-10-01',
        limit: past,
      },
    ];
    renderRow(row({ history }), true);
    await userEvent.selectOptions(screen.getByLabelText('Period'), 'YEARLY');
    expect(
      screen.getByText(/September 2026 and October 2026 will be left/)
    ).toBeInTheDocument();
  });
});

function TwoRows(): ReactElement {
  const [editing, setEditing] = useState<string | null>(null);
  const rows = [
    row({
      target: { type: 'category', id: 'a', name: 'Food' },
      limit: null,
      state: 'none',
    }),
    row({
      target: { type: 'category', id: 'b', name: 'Rent' },
      limit: null,
      state: 'none',
    }),
  ];
  return (
    <ul>
      {rows.map((r) => (
        <LimitRow
          key={r.target.id}
          hid="hh-1"
          row={r}
          currency="EUR"
          editing={editing === r.target.id}
          onEdit={() => {
            setEditing(r.target.id);
          }}
          onDone={() => {
            setEditing(null);
          }}
        />
      ))}
    </ul>
  );
}

describe('LimitRow switching', () => {
  it('drops unsaved edits of a row when another row opens', async () => {
    render(<TwoRows />);
    await userEvent.click(
      screen.getByRole('button', { name: 'Set limit for Food' })
    );
    await userEvent.type(screen.getByLabelText('Amount'), '123');
    await userEvent.click(
      screen.getByRole('button', { name: 'Set limit for Rent' })
    );
    expect(screen.getAllByLabelText('Amount')).toHaveLength(1);
    expect(screen.getByLabelText('Amount')).toHaveValue('');
    expect(saveMutate).not.toHaveBeenCalled();
  });

  it('returns focus to the row button when the form closes', async () => {
    render(<TwoRows />);
    await userEvent.click(
      screen.getByRole('button', { name: 'Set limit for Food' })
    );
    await userEvent.keyboard('{Escape}');
    expect(
      screen.getByRole('button', { name: 'Set limit for Food' })
    ).toHaveFocus();
  });

  it('keeps focus in the newly opened row', async () => {
    render(<TwoRows />);
    await userEvent.click(
      screen.getByRole('button', { name: 'Set limit for Food' })
    );
    await userEvent.click(
      screen.getByRole('button', { name: 'Set limit for Rent' })
    );
    expect(screen.getByLabelText('Amount')).toHaveFocus();
  });

  it('says the group is gone when its limit was already removed (404)', async () => {
    removeMutate.mockRejectedValue(new ApiError(404, {}));
    const target = { type: 'group', id: 'g1', name: 'Groceries' } as const;
    renderRow(row({ target, limit: makeGroupLimit('g1') }));
    await userEvent.click(
      screen.getByRole('button', { name: 'Remove limit for Groceries' })
    );
    await userEvent.click(
      await screen.findByRole('button', { name: 'Remove' })
    );
    await waitFor(() => expect(refresh).toHaveBeenCalledWith(true));
    expect(toast).toHaveBeenCalledWith(
      expect.objectContaining({
        title:
          'The group was deleted or the limit no longer exists — the list was refreshed.',
      })
    );
    expect(refresh).toHaveBeenCalledWith(true);
  });
});
