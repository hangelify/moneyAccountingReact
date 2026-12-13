import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import '@/i18n';
import type {
  BillsByCategoryResponse,
  BillsByGroupResponse,
  BillsOutsideLimitsResponse,
} from '@/types/billsSlice';
import type { LimitPeriodRef } from '@/api/buildBillsQueryParams';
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
  slice: { kind: 'category', id: 'cat-1', period: null },
  data: null,
  unavailable: false,
  failed: false,
  stale: false,
  rows: undefined,
  ...over,
});

const outsideView = (
  period: LimitPeriodRef,
  over: Partial<SliceView> = {}
): SliceView => ({
  ...categoryView(over),
  slice: { kind: 'outside_limits', period },
});

const MONTH: LimitPeriodRef = {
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

describe('SliceHeader: category period', () => {
  it('adds the period to the chip', () => {
    render(
      <SliceHeader
        view={categoryView({
          slice: { kind: 'category', id: 'cat-1', period: MONTH },
          data: byCategory(),
        })}
        onRemove={vi.fn()}
      />
    );
    expect(screen.getByText('Category: Food · November 2026')).toBeVisible();
    expect(screen.getByText('In Food: €12.50')).toBeVisible();
  });
});

describe('SliceHeader: group', () => {
  const DEC: LimitPeriodRef = { period_type: 'MONTHLY', date: '2026-12-01' };
  const byGroup = (
    category: BillsByGroupResponse['category'] = null
  ): BillsByGroupResponse => ({
    data: [],
    meta: META,
    group: { id: 'g-1', name: 'Food' },
    category,
    period_type: 'MONTHLY',
    start: '2026-12-01',
    end: '2027-01-01',
    group_total: 40,
    household_currency: 'EUR',
    unconverted_lines: 0,
  });
  const groupView = (
    category: string | null,
    over: Partial<SliceView> = {}
  ): SliceView =>
    categoryView({
      slice: { kind: 'group', id: 'g-1', category, period: DEC },
      ...over,
    });

  it('shows the period while loading', () => {
    render(<SliceHeader view={groupView(null)} onRemove={vi.fn()} />);
    expect(screen.getByText('Group: … · December 2026')).toBeVisible();
  });

  it('shows the group and its total', () => {
    render(
      <SliceHeader
        view={groupView(null, { data: byGroup() })}
        onRemove={vi.fn()}
      />
    );
    expect(screen.getByText('Group: Food · December 2026')).toBeVisible();
    expect(screen.getByText('In Food: €40.00')).toBeVisible();
  });

  it('shows the filtered category', () => {
    render(
      <SliceHeader
        view={groupView('c-dairy', {
          data: byGroup({ id: 'c-dairy', name: 'Dairy', archived: false }),
        })}
        onRemove={vi.fn()}
      />
    );
    expect(
      screen.getByText('Group: Food › Dairy · December 2026')
    ).toBeVisible();
    expect(screen.getByText('In Food › Dairy: €40.00')).toBeVisible();
  });

  it('names the lines without a category', () => {
    render(
      <SliceHeader
        view={groupView('none', { data: byGroup() })}
        onRemove={vi.fn()}
      />
    );
    expect(
      screen.getByText('Group: Food › No category · December 2026')
    ).toBeVisible();
  });

  it('says the group is unavailable', () => {
    render(
      <SliceHeader
        view={groupView(null, { unavailable: true })}
        onRemove={vi.fn()}
      />
    );
    expect(screen.getByText('Group unavailable')).toBeVisible();
  });

  it('names the filter without an ellipsis after an error', () => {
    render(
      <SliceHeader
        view={groupView(null, { failed: true })}
        onRemove={vi.fn()}
      />
    );
    expect(screen.getByText('Group filter')).toBeVisible();
  });

  it('removes the group filter', async () => {
    const onRemove = vi.fn();
    render(<SliceHeader view={groupView(null)} onRemove={onRemove} />);
    await userEvent.click(
      screen.getByRole('button', { name: 'Remove group filter' })
    );
    expect(onRemove).toHaveBeenCalledTimes(1);
  });
});
