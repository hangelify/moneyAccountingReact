import '@/i18n';
import { describe, it, expect } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { LimitHistory } from './LimitHistory';
import type { HistoryEntry } from './limitHistory';
import { makeLimit } from './testLimits';

const version = (
  from: string,
  lastMonth: string | null,
  amount: number,
  currency = 'EUR'
): HistoryEntry => ({
  kind: 'version',
  from,
  lastMonth,
  limit: makeLimit({ amount, currency, effective_from: from }),
});

const toggle = (): HTMLElement =>
  screen.getByRole('button', { name: 'Limit history for Food' });

describe('LimitHistory', () => {
  it('renders nothing for a single entry', () => {
    const { container } = render(
      <LimitHistory
        name="Food"
        hasCurrentLimit
        entries={[version('2026-11-01', null, 400)]}
      />
    );
    expect(container).toBeEmptyDOMElement();
  });

  it('shows a single entry when there is no current limit', async () => {
    render(
      <LimitHistory
        name="Food"
        hasCurrentLimit={false}
        entries={[version('2026-09-01', '2026-10-01', 300)]}
      />
    );
    await userEvent.click(toggle());
    const items = within(screen.getByRole('list')).getAllByRole('listitem');
    expect(items.map((i) => i.textContent)).toEqual([
      'Sep–Oct 2026 · €300.00 / month',
    ]);
  });

  it('keeps the list hidden until expanded', async () => {
    render(
      <LimitHistory
        name="Food"
        hasCurrentLimit
        entries={[
          version('2026-11-01', null, 400),
          version('2026-09-01', '2026-10-01', 300),
        ]}
      />
    );
    expect(screen.queryByRole('list')).not.toBeInTheDocument();
    await userEvent.click(toggle());
    expect(screen.getByRole('list')).toBeVisible();
    await userEvent.click(toggle());
    expect(screen.queryByRole('list')).not.toBeInTheDocument();
  });

  it('expands to versions newest first', async () => {
    render(
      <LimitHistory
        name="Food"
        hasCurrentLimit
        entries={[
          version('2026-11-01', null, 400),
          version('2026-09-01', '2026-10-01', 300),
        ]}
      />
    );
    expect(toggle()).toHaveAttribute('aria-expanded', 'false');
    await userEvent.click(toggle());
    expect(toggle()).toHaveAttribute('aria-expanded', 'true');
    const items = within(screen.getByRole('list')).getAllByRole('listitem');
    expect(items.map((i) => i.textContent)).toEqual([
      'Since Nov 2026 · €400.00 / month',
      'Sep–Oct 2026 · €300.00 / month',
    ]);
  });

  it('shows a gap as No limit', async () => {
    render(
      <LimitHistory
        name="Food"
        hasCurrentLimit
        entries={[
          version('2026-07-01', null, 400),
          { kind: 'gap', from: '2026-05-01', lastMonth: '2026-06-01' },
          version('2026-01-01', '2026-04-01', 300),
        ]}
      />
    );
    await userEvent.click(toggle());
    expect(screen.getByText('May–Jun 2026 · No limit')).toBeInTheDocument();
  });

  it('shows an old version in its own currency', async () => {
    render(
      <LimitHistory
        name="Food"
        hasCurrentLimit
        entries={[
          version('2026-11-01', null, 400),
          version('2026-09-01', '2026-10-01', 300, 'USD'),
        ]}
      />
    );
    await userEvent.click(toggle());
    expect(screen.getByText(/\$300\.00/)).toBeInTheDocument();
  });
});
