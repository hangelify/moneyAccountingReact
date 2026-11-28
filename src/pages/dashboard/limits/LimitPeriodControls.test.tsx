import '@/i18n';
import { describe, it, expect, vi, type Mock } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import type { LimitPeriodType } from '@/lib/limitPeriods';
import { LimitPeriodControls } from './LimitPeriodControls';

function setup(type: LimitPeriodType, start: string): Mock {
  const onChange = vi.fn();
  render(
    <MemoryRouter>
      <LimitPeriodControls
        type={type}
        start={start}
        hid="hh-1"
        onChange={onChange}
        today="2026-11-19"
      />
    </MemoryRouter>
  );
  return onChange;
}

describe('LimitPeriodControls', () => {
  it('shows the current period with days left and steps back and forward', async () => {
    const onChange = setup('MONTHLY', '2026-11-01');
    expect(screen.getByText('November 2026')).toBeInTheDocument();
    expect(screen.getByText('12 days left')).toBeInTheDocument();
    await userEvent.click(
      screen.getByRole('button', { name: 'Previous period' })
    );
    expect(onChange).toHaveBeenCalledWith({
      type: 'MONTHLY',
      date: '2026-10-01',
    });
    await userEvent.click(screen.getByRole('button', { name: 'Next period' }));
    expect(onChange).toHaveBeenCalledWith({
      type: 'MONTHLY',
      date: '2026-12-01',
    });
  });

  it('marks a future period as planned and blocks stepping further', () => {
    setup('MONTHLY', '2026-12-01');
    expect(
      screen.getByText('Planned, starts December 1, 2026')
    ).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Next period' })).toBeDisabled();
    expect(
      screen.getByRole('button', { name: 'Previous period' })
    ).toBeEnabled();
  });

  it('shows no caption for a past period', () => {
    setup('QUARTERLY', '2026-07-01');
    expect(screen.getByText('Q3 2026')).toBeInTheDocument();
    expect(screen.queryByText(/days? left|Planned/)).not.toBeInTheDocument();
  });

  it('switches period type to the current period of that type', async () => {
    const onChange = setup('MONTHLY', '2026-11-01');
    await userEvent.click(screen.getByRole('tab', { name: 'Half-year' }));
    expect(onChange).toHaveBeenCalledWith({
      type: 'SEMI_ANNUAL',
      date: '2026-07-01',
    });
  });

  it('links to the limits settings', () => {
    setup('MONTHLY', '2026-11-01');
    expect(screen.getByRole('link', { name: 'Set up limits' })).toHaveAttribute(
      'href',
      '/households/hh-1/limits'
    );
  });
});
