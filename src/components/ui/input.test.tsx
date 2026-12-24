import { describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import { Input } from './input';

describe('Input', () => {
  // iOS Safari gives a native-looking date input a min-width of its own, so it
  // runs into the next field. jsdom has no layout: this checks the reset only.
  it('drops the native look of a date input and lets it shrink', () => {
    render(<Input type="date" aria-label="Date" className="w-40" />);
    expect(screen.getByLabelText('Date')).toHaveClass(
      'appearance-none',
      'min-w-0',
      'w-40'
    );
  });

  it('leaves other inputs alone', () => {
    render(<Input type="text" aria-label="Note" />);
    expect(screen.getByLabelText('Note')).not.toHaveClass('appearance-none');
  });
});
