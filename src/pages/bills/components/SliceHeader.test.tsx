import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import '@/i18n';
import type {
  BillsByCategoryResponse,
  BillsOutsideLimitsResponse,
} from '@/types/billsSlice';
import type { OutsideLimitsFilter } from '@/api/buildBillsQueryParams';
import type { SliceView } from '../listSlice';
import { SliceHeader } from './SliceHeader';

const META = { total: 0, page: 1, limit: 20, total_pages: 0 };

const byCategory = (unconverted = 0): BillsByCategoryResponse => ({
  data: [],
  meta: META,
  category: { id: 'cat-1', name: 'Food', archived: false },
  category_total: 12.5,
  household_currency: 'EUR',
  unconverted_lines: unconverted,
});

const outsideData: BillsOutsideLimitsResponse = {
  data: [],
  meta: META,
  period_type: 'MONTHLY',
  start: '2026-11-01',
  end: '2026-12-01',
  other_total: 87.3,
  household_currency: 'EUR',
  unconverted_lines: 0,
};

const categoryView = (over: Partial<SliceView> = {}): SliceView => ({
  kind: 'category',
  outsideLimits: null,
  data: null,
  unavailable: false,
  failed: false,
  stale: false,
  rows: undefined,
  ...over,
});

const outsideView = (
  outsideLimits: OutsideLimitsFilter,
  over: Partial<SliceView> = {}
): SliceView => ({
  ...categoryView(over),
  kind: 'outside_limits',
  outsideLimits,
});

const MONTH: OutsideLimitsFilter = {
  period_type: 'MONTHLY',
  date: '2026-11-01',
};

describe('SliceHeader: category', () => {
  it('shows a pending name while loading', () => {
    render(<SliceHeader view={categoryView()} onRemove={vi.fn()} />);
    expect(screen.getByText('Category: …')).toBeVisible();
  });

  it('says the category is unavailable', () => {
    render(
      <SliceHeader
        view={categoryView({ unavailable: true })}
        onRemove={vi.fn()}
      />
    );
    expect(screen.getByText('Category unavailable')).toBeVisible();
  });

  it('names the filter without an ellipsis after an error', () => {
    render(
      <SliceHeader view={categoryView({ failed: true })} onRemove={vi.fn()} />
    );
    expect(screen.getByText('Category filter')).toBeVisible();
    expect(screen.queryByText(/…/)).toBeNull();
  });

  it('shows the category and its total', () => {
    render(
      <SliceHeader
        view={categoryView({ data: byCategory() })}
        onRemove={vi.fn()}
      />
    );
    expect(screen.getByText('Category: Food')).toBeVisible();
    expect(screen.getByText('In Food: €12.50')).toBeVisible();
  });

  it('notes the lines without a rate', () => {
    render(
      <SliceHeader
        view={categoryView({ data: byCategory(2) })}
        onRemove={vi.fn()}
      />
    );
    expect(
      screen.getByText('2 lines without an exchange rate are not in the total')
    ).toBeVisible();
  });

  it('removes the category filter', async () => {
    const onRemove = vi.fn();
    render(<SliceHeader view={categoryView()} onRemove={onRemove} />);
    await userEvent.click(
      screen.getByRole('button', { name: 'Remove category filter' })
    );
    expect(onRemove).toHaveBeenCalledTimes(1);
  });
});

describe('SliceHeader: outside limits', () => {
  it('shows the period at once, before the data', () => {
    render(<SliceHeader view={outsideView(MONTH)} onRemove={vi.fn()} />);
    expect(screen.getByText('Outside limits: November 2026')).toBeVisible();
    expect(screen.queryByText(/€/)).toBeNull();
  });

  it('shows a quarter', () => {
    render(
      <SliceHeader
        view={outsideView({ period_type: 'QUARTERLY', date: '2026-10-01' })}
        onRemove={vi.fn()}
      />
    );
    expect(screen.getByText('Outside limits: Q4 2026')).toBeVisible();
  });

  it('shows the total outside limits', () => {
    render(
      <SliceHeader
        view={outsideView(MONTH, { data: outsideData })}
        onRemove={vi.fn()}
      />
    );
    expect(screen.getByText('Outside limits: €87.30')).toBeVisible();
  });

  it('dims a stale total', () => {
    render(
      <SliceHeader
        view={outsideView(MONTH, { data: outsideData, stale: true })}
        onRemove={vi.fn()}
      />
    );
    expect(
      screen.getByText('Outside limits: €87.30').parentElement
    ).toHaveClass('opacity-60');
  });

  it('removes the outside-limits filter', async () => {
    const onRemove = vi.fn();
    render(<SliceHeader view={outsideView(MONTH)} onRemove={onRemove} />);
    await userEvent.click(
      screen.getByRole('button', { name: 'Remove outside-limits filter' })
    );
    expect(onRemove).toHaveBeenCalledTimes(1);
  });
});
