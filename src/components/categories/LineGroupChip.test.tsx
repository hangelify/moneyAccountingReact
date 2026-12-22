import '@/i18n';
import { describe, it, expect, vi } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { CategoryGroup } from '@/types/categoryGroups';
import { LineGroupChip } from './LineGroupChip';

function group(id: string, name: string): CategoryGroup {
  return {
    id,
    name,
    sort_order: 0,
    template_key: null,
    created_at: '',
    updated_at: '',
    categories: [],
  };
}

const GROUPS = [group('g1', 'Food'), group('g2', 'Pets')];

function renderChip(props: Partial<Parameters<typeof LineGroupChip>[0]> = {}): {
  onMove: ReturnType<typeof vi.fn>;
  onReset: ReturnType<typeof vi.fn>;
} {
  const onMove = vi.fn();
  const onReset = vi.fn();
  render(
    <LineGroupChip
      group={{ id: 'g1', name: 'Food', manual: false }}
      lineName="Bread"
      groups={GROUPS}
      hasCategory
      onMove={onMove}
      onReset={onReset}
      {...props}
    />
  );
  return { onMove, onReset };
}

const trigger = (): HTMLElement =>
  screen.getByRole('button', { name: /group of bread/i });

describe('LineGroupChip', () => {
  it('shows the group', () => {
    renderChip();
    expect(trigger()).toHaveTextContent('Food');
    expect(trigger()).not.toHaveTextContent(/manually/);
  });

  it('marks a manual group', () => {
    renderChip({ group: { id: 'g2', name: 'Pets', manual: true } });
    expect(trigger()).toHaveTextContent('Pets · manually');
  });

  it('shows a line in no group', () => {
    renderChip({ group: null });
    expect(trigger()).toHaveTextContent('No group');
  });

  it('lists the groups with the current one checked', async () => {
    renderChip();
    await userEvent.click(trigger());
    const items = screen.getAllByRole('menuitemradio');
    expect(items.map((i) => i.textContent)).toEqual(['Food', 'Pets']);
    expect(items[0]).toHaveAttribute('aria-checked', 'true');
  });

  it('moves the line to the picked group', async () => {
    const { onMove } = renderChip();
    await userEvent.click(trigger());
    await userEvent.click(screen.getByRole('menuitemradio', { name: 'Pets' }));
    expect(onMove).toHaveBeenCalledWith(GROUPS[1]);
  });

  it("offers the category's group only for a manual group", async () => {
    const { onReset } = renderChip({
      group: { id: 'g2', name: 'Pets', manual: true },
    });
    await userEvent.click(trigger());
    await userEvent.click(
      screen.getByRole('menuitem', { name: "Use the category's group" })
    );
    expect(onReset).toHaveBeenCalled();
  });

  it('has no reset for a non-manual group', async () => {
    renderChip();
    await userEvent.click(trigger());
    expect(
      screen.queryByRole('menuitem', { name: "Use the category's group" })
    ).not.toBeInTheDocument();
  });

  it("says a manual group's limit, if any, wins over the category's", async () => {
    renderChip({ group: { id: 'g2', name: 'Pets', manual: true } });
    const hint =
      "If Pets has a limit, this counts toward it instead of the category's.";
    expect(trigger()).toHaveAttribute('title', hint);
    await userEvent.click(trigger());
    expect(within(screen.getByRole('menu')).getByText(hint)).toBeVisible();
  });

  it('drops the category part when the line has none', async () => {
    renderChip({
      group: { id: 'g2', name: 'Pets', manual: true },
      hasCategory: false,
    });
    const hint = 'If Pets has a limit, this counts toward it.';
    expect(trigger()).toHaveAttribute('title', hint);
    await userEvent.click(trigger());
    expect(within(screen.getByRole('menu')).getByText(hint)).toBeVisible();
  });

  it('gives the hint to screen readers', async () => {
    renderChip({ group: { id: 'g2', name: 'Pets', manual: true } });
    const hint =
      "If Pets has a limit, this counts toward it instead of the category's.";
    expect(trigger()).toHaveAccessibleDescription(hint);
    await userEvent.click(trigger());
    expect(screen.getByRole('menu')).toHaveAccessibleDescription(hint);
  });

  it('gives no hint for a non-manual group', async () => {
    renderChip();
    expect(trigger()).not.toHaveAttribute('title');
    expect(trigger()).toHaveAccessibleDescription('');
    await userEvent.click(trigger());
    expect(screen.queryByText(/has a limit/i)).not.toBeInTheDocument();
  });

  it('disables the menu while groups load', () => {
    renderChip({ groups: undefined });
    expect(trigger()).toBeDisabled();
  });
});
