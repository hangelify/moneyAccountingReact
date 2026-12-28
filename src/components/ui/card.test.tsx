import { describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Card, CardContent, CardHeader, CardTitle } from './card';

describe('Card', () => {
  it.each([
    ['sm', 'p-3 sm:p-4'],
    ['md', 'p-4'],
    ['lg', 'p-4 sm:p-6'],
    ['xl', 'p-6'],
  ] as const)('%s padding', (padding, classes) => {
    render(<Card padding={padding}>Text</Card>);
    expect(screen.getByText('Text')).toHaveClass(
      'rounded-lg border bg-card text-card-foreground',
      classes
    );
  });

  it('has the md padding by default and none on request', () => {
    const { rerender } = render(<Card>Text</Card>);
    expect(screen.getByText('Text')).toHaveClass('p-4');
    rerender(<Card padding="none">Text</Card>);
    expect(screen.getByText('Text').className).not.toMatch(/\bp-/);
  });

  it('lets className override its own classes', () => {
    render(<Card className="p-3">Text</Card>);
    expect(screen.getByText('Text')).toHaveClass('p-3');
    expect(screen.getByText('Text')).not.toHaveClass('p-4');
  });

  it('turns its child into the card with asChild', async () => {
    const onClick = vi.fn();
    const { container } = render(
      <Card asChild className="text-left">
        <button type="button" onClick={onClick}>
          Open
        </button>
      </Card>
    );
    const button = screen.getByRole('button', { name: 'Open' });
    expect(container.firstChild).toBe(button);
    expect(button).toHaveClass('rounded-lg', 'p-4', 'text-left');
    await userEvent.click(button);
    expect(onClick).toHaveBeenCalledOnce();
  });

  it('has a header with a title, and content', () => {
    render(
      <Card padding="none">
        <CardHeader data-testid="header">
          <CardTitle>Food</CardTitle>
        </CardHeader>
        <CardContent asChild>
          <ul>
            <li>Bread</li>
          </ul>
        </CardContent>
      </Card>
    );
    expect(screen.getByTestId('header')).toHaveClass('border-b', 'px-4');
    expect(screen.getByRole('heading', { level: 2, name: 'Food' })).toHaveClass(
      'font-semibold'
    );
    expect(screen.getByRole('list')).toHaveClass('px-4');
  });
});
