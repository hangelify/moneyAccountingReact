import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import { Alert, AlertDescription, AlertTitle } from './alert';

describe('Alert', () => {
  it.each([
    ['default', 'bg-muted text-foreground'],
    ['info', 'border-info/40 bg-info/10 text-info'],
    ['success', 'border-success/40 bg-success/10 text-success'],
    ['warning', 'border-warning/40 bg-warning/10 text-warning'],
    ['destructive', 'border-destructive/40 bg-destructive/10 text-foreground'],
  ] as const)('%s variant', (variant, classes) => {
    render(
      <Alert variant={variant} data-testid="a">
        Text
      </Alert>
    );
    expect(screen.getByTestId('a')).toHaveClass(
      'rounded-md',
      'border',
      'p-3',
      'text-sm',
      ...classes.split(' ')
    );
  });

  it('has no role of its own and passes the given one', () => {
    const { rerender } = render(<Alert data-testid="a">Text</Alert>);
    expect(screen.getByTestId('a')).not.toHaveAttribute('role');
    rerender(<Alert role="status">Text</Alert>);
    expect(screen.getByRole('status')).toHaveTextContent('Text');
  });

  it('hides the icon from screen readers and renders actions', () => {
    render(
      <Alert icon={<svg data-testid="icon" />} actions={<button>Retry</button>}>
        <AlertTitle>Title</AlertTitle>
        <AlertDescription>Details</AlertDescription>
      </Alert>
    );
    expect(
      screen.getByTestId('icon').closest('[aria-hidden="true"]')
    ).not.toBeNull();
    expect(screen.getByRole('button', { name: 'Retry' })).toBeInTheDocument();
    expect(screen.getByText('Title')).toHaveClass('font-medium');
    expect(screen.getByText('Details')).toBeInTheDocument();
  });

  it('adds no wrapper for an empty icon or actions', () => {
    const { container, rerender } = render(<Alert>Text</Alert>);
    const plain = container.innerHTML;
    rerender(
      <Alert icon={null} actions={false}>
        Text
      </Alert>
    );
    expect(container.innerHTML).toBe(plain);
  });

  it('breaks a long word instead of overflowing', () => {
    render(<Alert>{'x'.repeat(300)}</Alert>);
    expect(screen.getByText(/^x+$/)).toHaveClass('min-w-0', 'break-words');
  });
});
