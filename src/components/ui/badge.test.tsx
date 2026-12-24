import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import { Badge } from './badge';

describe('Badge', () => {
  it.each([
    ['default', 'bg-primary text-primary-foreground'],
    ['secondary', 'bg-secondary text-secondary-foreground'],
    ['outline', 'border text-foreground'],
    ['success', 'bg-success/10 text-success'],
    ['warning', 'bg-warning/10 text-warning'],
    ['info', 'bg-info/10 text-info'],
    [
      'destructive',
      'border border-destructive/40 bg-destructive/10 text-foreground',
    ],
  ] as const)('%s variant', (variant, classes) => {
    render(<Badge variant={variant}>New</Badge>);
    expect(screen.getByText('New')).toHaveClass(...classes.split(' '));
  });

  it('is a default-size primary pill without props', () => {
    render(<Badge>New</Badge>);
    const badge = screen.getByText('New');
    expect(badge.tagName).toBe('SPAN');
    expect(badge).toHaveClass(
      'rounded-full',
      'text-xs',
      'px-2',
      'py-0.5',
      'bg-primary'
    );
  });

  it('sm is tighter', () => {
    render(<Badge size="sm">New</Badge>);
    expect(screen.getByText('New')).toHaveClass('px-1.5', 'py-0');
    expect(screen.getByText('New')).not.toHaveClass('px-2');
  });

  it('merges className and passes attributes', () => {
    render(
      <Badge className="ml-2 px-4" title="Hint">
        New
      </Badge>
    );
    expect(screen.getByTitle('Hint')).toHaveClass('ml-2', 'px-4');
    expect(screen.getByTitle('Hint')).not.toHaveClass('px-2');
  });
});
