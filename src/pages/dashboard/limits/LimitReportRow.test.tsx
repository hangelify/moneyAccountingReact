import '@/i18n';
import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import type { LimitReportFigures } from '@/types/limitReport';
import { LimitReportRow } from './LimitReportRow';

const figures = (o: Partial<LimitReportFigures>): LimitReportFigures => ({
  limit: 100,
  spent: 40,
  remaining: 60,
  percent: 40,
  carried_in: 0,
  base_limit: 100,
  ...o,
});

describe('LimitReportRow', () => {
  it('renders nameAddon next to the name and details before the footer', () => {
    render(
      <LimitReportRow
        name="Groceries"
        currency="EUR"
        figures={figures({})}
        nameAddon={<button type="button">addon</button>}
        details={<p>details</p>}
        footer={<p>footer</p>}
      />
    );
    const name = screen.getByText('Groceries');
    expect(name.parentElement).toContainElement(screen.getByText('addon'));
    const details = screen.getByText('details');
    expect(
      details.compareDocumentPosition(screen.getByText('footer')) &
        Node.DOCUMENT_POSITION_FOLLOWING
    ).toBeTruthy();
    expect(
      screen
        .getByText('Spent €40.00 of €100.00')
        .compareDocumentPosition(details) & Node.DOCUMENT_POSITION_FOLLOWING
    ).toBeTruthy();
  });

  it('names the source of a carry-over', () => {
    render(
      <LimitReportRow
        name="Food"
        currency="EUR"
        figures={figures({ carried_in: -10, base_limit: 300, limit: 290 })}
        carriedFromLabel="September 2026"
      />
    );
    expect(
      screen.getByText(
        'Limit €290.00 = base €300.00 + carry-over -€10.00 from September 2026'
      )
    ).toBeInTheDocument();
  });

  it('shows an over-limit row', () => {
    render(
      <LimitReportRow
        name="Food"
        currency="EUR"
        figures={figures({ spent: 112, remaining: -12, percent: 112 })}
      />
    );
    expect(screen.getByText('Over by €12.00')).toBeInTheDocument();
    expect(screen.getByText('112%')).toBeInTheDocument();
    const bar = screen.getByRole('progressbar', { name: 'Food' });
    expect(bar).toHaveAttribute('aria-valuenow', '100');
    expect(bar.getAttribute('aria-valuetext')).toBe('112%, Over by €12.00');
    expect(bar.firstElementChild).toHaveClass('bg-destructive-text');
  });

  it('shows an ok row', () => {
    render(<LimitReportRow name="Food" currency="EUR" figures={figures({})} />);
    expect(screen.getByText('Spent €40.00 of €100.00')).toBeInTheDocument();
    expect(screen.getByText('Left €60.00')).toBeInTheDocument();
    const bar = screen.getByRole('progressbar');
    expect(bar).toHaveAttribute('aria-valuenow', '40');
    expect(bar.firstElementChild).toHaveClass('bg-success');
  });

  it('shows the breakdown only when the carry-over is not zero', () => {
    const { rerender } = render(
      <LimitReportRow
        name="Food"
        currency="EUR"
        figures={figures({ limit: 90, base_limit: 100, carried_in: -10 })}
      />
    );
    expect(
      screen.getByText('Limit €90.00 = base €100.00 + carry-over -€10.00')
    ).toBeInTheDocument();
    rerender(
      <LimitReportRow
        name="Food"
        currency="EUR"
        figures={figures({ limit: 120, base_limit: 100, carried_in: 20 })}
      />
    );
    expect(
      screen.getByText('Limit €120.00 = base €100.00 + carry-over +€20.00')
    ).toBeInTheDocument();
    rerender(
      <LimitReportRow name="Food" currency="EUR" figures={figures({})} />
    );
    expect(screen.queryByText(/carry-over/)).not.toBeInTheDocument();
    rerender(
      <LimitReportRow
        name="Food"
        currency="EUR"
        figures={figures({
          base_limit: null,
          limit: null,
          remaining: null,
          percent: null,
          carried_in: 5,
        })}
      />
    );
    expect(screen.queryByText(/carry-over/)).not.toBeInTheDocument();
  });

  it('shows the inaccurate carry-over note', () => {
    render(
      <LimitReportRow
        name="Food"
        currency="EUR"
        carryIncomplete
        figures={figures({})}
      />
    );
    expect(
      screen.getByText(
        'Carry-over may be inaccurate: earlier periods have lines without an exchange rate'
      )
    ).toBeInTheDocument();
  });

  it('renders the footer', () => {
    render(
      <LimitReportRow
        name="Food"
        currency="EUR"
        figures={figures({})}
        footer={<p>footer here</p>}
      />
    );
    expect(screen.getByText('footer here')).toBeInTheDocument();
  });

  it('shows a limit without an exchange rate and no bar', () => {
    render(
      <LimitReportRow
        name="Food"
        currency="EUR"
        noRate={{ amount: 100, currency: 'USD' }}
        figures={figures({
          limit: null,
          remaining: null,
          percent: null,
          spent: 30,
        })}
      />
    );
    expect(
      screen.getByText('Limit $100.00 — no exchange rate')
    ).toBeInTheDocument();
    expect(screen.getByText('Spent €30.00')).toBeInTheDocument();
    expect(screen.queryByRole('progressbar')).not.toBeInTheDocument();
  });

  it('warns about lines without an exchange rate', () => {
    render(
      <LimitReportRow
        name="Food"
        currency="EUR"
        unconvertedLines={2}
        figures={figures({})}
      />
    );
    expect(
      screen.getByText(
        '2 lines without an exchange rate — spending is incomplete'
      )
    ).toBeInTheDocument();
  });

  it('marks an archived category', () => {
    render(
      <LimitReportRow
        name="Food"
        currency="EUR"
        archived
        figures={figures({})}
      />
    );
    expect(screen.getByText('Archived')).toBeInTheDocument();
  });

  it('links the name when given an href', () => {
    render(
      <MemoryRouter>
        <LimitReportRow
          name="Food"
          currency="EUR"
          figures={figures({})}
          href="/bills/confirmed?category_id=c1"
        />
      </MemoryRouter>
    );
    expect(screen.getByRole('link', { name: 'Food' })).toHaveAttribute(
      'href',
      '/bills/confirmed?category_id=c1'
    );
    // Visible as a link without hover (touch screens).
    expect(screen.getByRole('link', { name: 'Food' })).toHaveClass('underline');
  });

  it('keeps the name as text without an href', () => {
    render(<LimitReportRow name="Food" currency="EUR" figures={figures({})} />);
    expect(screen.queryByRole('link')).toBeNull();
    expect(screen.getByText('Food')).toBeInTheDocument();
  });
});
