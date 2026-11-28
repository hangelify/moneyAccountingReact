import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import '@/i18n';
import { CategoryFilterChip } from './CategoryFilterChip';

describe('CategoryFilterChip', () => {
  it('shows the category and removes the filter', async () => {
    const onRemove = vi.fn();
    render(
      <CategoryFilterChip name="Food" unavailable={false} onRemove={onRemove} />
    );
    expect(screen.getByText('Category: Food')).toBeVisible();
    await userEvent.click(
      screen.getByRole('button', { name: 'Remove category filter' })
    );
    expect(onRemove).toHaveBeenCalledTimes(1);
  });

  it('says the category is unavailable', () => {
    render(<CategoryFilterChip name={null} unavailable onRemove={vi.fn()} />);
    expect(screen.getByText('Category unavailable')).toBeVisible();
  });
});
