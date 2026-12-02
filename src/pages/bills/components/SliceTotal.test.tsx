import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import '@/i18n';
import { SliceTotal } from './SliceTotal';

describe('SliceTotal', () => {
  it('renders the total and no note when every line converted', () => {
    const { container } = render(
      <SliceTotal text="In Food: €42.34" unconvertedLines={0} stale={false} />
    );
    expect(screen.getByText('In Food: €42.34')).toBeVisible();
    expect(screen.queryByText(/exchange rate/)).toBeNull();
    expect(container.firstChild).not.toHaveClass('opacity-60');
  });

  it('notes one unconverted line', () => {
    render(
      <SliceTotal text="In Food: €0.00" unconvertedLines={1} stale={false} />
    );
    expect(
      screen.getByText('1 line without an exchange rate is not in the total')
    ).toBeVisible();
  });

  it('dims a stale total', () => {
    const { container } = render(
      <SliceTotal text="In Food: €42.34" unconvertedLines={0} stale />
    );
    expect(container.firstChild).toHaveClass('opacity-60');
  });
});
