import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import '@/i18n';
import { SliceFilterChip } from './SliceFilterChip';

describe('SliceFilterChip', () => {
  it('shows the label and removes the filter', async () => {
    const onRemove = vi.fn();
    render(
      <SliceFilterChip
        label="Category: Food"
        removeLabel="Remove category filter"
        onRemove={onRemove}
      />
    );
    expect(screen.getByText('Category: Food')).toBeVisible();
    await userEvent.click(
      screen.getByRole('button', { name: 'Remove category filter' })
    );
    expect(onRemove).toHaveBeenCalledTimes(1);
  });
});
