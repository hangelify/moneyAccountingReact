import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi, type Mock } from 'vitest';
import { PeriodStepper } from './PeriodStepper';

function setup(nextDisabled = false): {
  onPrev: Mock;
  onNext: Mock;
} {
  const onPrev = vi.fn();
  const onNext = vi.fn();
  render(
    <PeriodStepper
      label="Nov 2026"
      onPrev={onPrev}
      onNext={onNext}
      nextDisabled={nextDisabled}
      prevLabel="Previous"
      nextLabel="Next"
    />
  );
  return { onPrev, onNext };
}

describe('PeriodStepper', () => {
  it('renders the label', () => {
    setup();
    expect(screen.getByText('Nov 2026')).toBeInTheDocument();
  });

  it('calls onPrev and onNext from the named buttons', async () => {
    const { onPrev, onNext } = setup();
    await userEvent.click(screen.getByRole('button', { name: 'Previous' }));
    await userEvent.click(screen.getByRole('button', { name: 'Next' }));
    expect(onPrev).toHaveBeenCalledTimes(1);
    expect(onNext).toHaveBeenCalledTimes(1);
  });

  it('disables only the next button when nextDisabled', () => {
    setup(true);
    expect(screen.getByRole('button', { name: 'Next' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Previous' })).toBeEnabled();
  });
});
