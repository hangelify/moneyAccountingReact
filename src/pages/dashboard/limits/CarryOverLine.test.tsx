import '@/i18n';
import { describe, it, expect, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import { CarryOverLine, type CarryOverLineProps } from './CarryOverLine';

const props = (o: Partial<CarryOverLineProps> = {}): CarryOverLineProps => ({
  categoryName: 'Food',
  remaining: -10,
  carryOver: true,
  timing: 'past',
  nextLabel: 'December 2026',
  currency: 'EUR',
  pending: false,
  onToggle: vi.fn(),
  ...o,
});

describe('CarryOverLine', () => {
  it('past debt: says what carries over and offers to stop', () => {
    const p = props();
    render(<CarryOverLine {...p} />);
    expect(
      screen.getByText('Balance -€10.00 carries over to December 2026')
    ).toBeInTheDocument();
    fireEvent.click(
      screen.getByRole('button', {
        name: "Don't carry over the balance of Food",
      })
    );
    expect(p.onToggle).toHaveBeenCalledWith(false);
  });

  it('current period says so far', () => {
    render(<CarryOverLine {...props({ remaining: 20, timing: 'current' })} />);
    expect(
      screen.getByText('Balance so far +€20.00 carries over to December 2026')
    ).toBeInTheDocument();
  });

  it('marked period offers to resume', () => {
    const p = props({ carryOver: false });
    render(<CarryOverLine {...p} />);
    expect(
      screen.getByText("Balance won't carry over to December 2026")
    ).toBeInTheDocument();
    fireEvent.click(
      screen.getByRole('button', { name: 'Carry over the balance of Food' })
    );
    expect(p.onToggle).toHaveBeenCalledWith(true);
  });

  it('no next period: says so, without a button', () => {
    const { rerender } = render(
      <CarryOverLine {...props({ nextLabel: null })} />
    );
    const text = "Balance won't carry over — the limit ends with this period";
    expect(screen.getByText(text)).toBeInTheDocument();
    expect(screen.queryByRole('button')).not.toBeInTheDocument();
    rerender(
      <CarryOverLine {...props({ nextLabel: null, carryOver: false })} />
    );
    expect(screen.getByText(text)).toBeInTheDocument();
    expect(screen.queryByRole('button')).not.toBeInTheDocument();
  });

  it('no next period and nothing to carry renders nothing', () => {
    const { container } = render(
      <CarryOverLine {...props({ nextLabel: null, remaining: 0 })} />
    );
    expect(container).toBeEmptyDOMElement();
  });

  it('renders nothing with nothing to carry', () => {
    const { container, rerender } = render(
      <CarryOverLine {...props({ remaining: 0 })} />
    );
    expect(container).toBeEmptyDOMElement();
    rerender(<CarryOverLine {...props({ remaining: null })} />);
    expect(container).toBeEmptyDOMElement();
  });

  it('marked period without a rate can still resume', () => {
    render(<CarryOverLine {...props({ carryOver: false, remaining: null })} />);
    expect(
      screen.getByRole('button', { name: 'Carry over the balance of Food' })
    ).toBeInTheDocument();
  });

  it('disables the button while pending', () => {
    render(<CarryOverLine {...props({ pending: true })} />);
    const button = screen.getByRole('button');
    expect(button).toBeDisabled();
    expect(button).toHaveAttribute('aria-busy', 'true');
  });
});
