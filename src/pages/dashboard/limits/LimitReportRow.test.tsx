import '@/i18n';
import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import type { LimitReportFigures } from '@/types/limitReport';
import { LimitReportRow } from './LimitReportRow';

const figures = (o: Partial<LimitReportFigures>): LimitReportFigures => ({
  limit: 100,
  spent: 40,
  remaining: 60,
  percent: 40,
  carried_in: 0,
  ...o,
});

describe('LimitReportRow', () => {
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
    expect(bar.firstElementChild).toHaveClass('bg-destructive');
  });

  it('shows an ok row', () => {
    render(<LimitReportRow name="Food" currency="EUR" figures={figures({})} />);
    expect(screen.getByText('Spent €40.00 of €100.00')).toBeInTheDocument();
    expect(screen.getByText('Left €60.00')).toBeInTheDocument();
    const bar = screen.getByRole('progressbar');
    expect(bar).toHaveAttribute('aria-valuenow', '40');
    expect(bar.firstElementChild).toHaveClass('bg-success');
  });

  it('shows the carry-over only when it is not zero', () => {
    const { rerender } = render(
      <LimitReportRow
        name="Food"
        currency="EUR"
        figures={figures({ carried_in: -10 })}
      />
    );
    expect(screen.getByText('Includes carry-over -€10.00')).toBeInTheDocument();
    rerender(
      <LimitReportRow
        name="Food"
        currency="EUR"
        figures={figures({ carried_in: 20 })}
      />
    );
    expect(screen.getByText('Includes carry-over +€20.00')).toBeInTheDocument();
    rerender(
      <LimitReportRow name="Food" currency="EUR" figures={figures({})} />
    );
    expect(screen.queryByText(/carry-over/)).not.toBeInTheDocument();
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
});
