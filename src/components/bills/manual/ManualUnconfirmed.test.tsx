import '@/i18n';
import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { ManualUnconfirmed } from './ManualUnconfirmed';

describe('ManualUnconfirmed', () => {
  it('alerts that the save was not confirmed and retries', async () => {
    const onRetry = vi.fn();
    render(<ManualUnconfirmed sending={false} onRetry={onRetry} />);
    const alert = screen.getByRole('alert');
    expect(alert).toHaveTextContent('Saving was not confirmed');
    expect(alert).toHaveClass('border-destructive/40', 'bg-destructive/10');
    await userEvent.click(screen.getByRole('button', { name: 'Retry' }));
    expect(onRetry).toHaveBeenCalledOnce();
  });

  it('disables Retry while sending', () => {
    render(<ManualUnconfirmed sending onRetry={vi.fn()} />);
    expect(screen.getByRole('button', { name: 'Retry' })).toBeDisabled();
  });
});
