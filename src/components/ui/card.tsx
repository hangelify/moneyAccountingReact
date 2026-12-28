import type * as React from 'react';
import { Slot } from '@radix-ui/react-slot';
import { cva, type VariantProps } from 'class-variance-authority';
import { cn } from '@/lib/utils';

const cardVariants = cva('rounded-lg border bg-card text-card-foreground', {
  variants: {
    padding: {
      none: '',
      sm: 'p-3 sm:p-4',
      md: 'p-4',
      lg: 'p-4 sm:p-6',
      xl: 'p-6',
    },
  },
  defaultVariants: { padding: 'md' },
});

export type CardProps = React.ComponentProps<'div'> &
  VariantProps<typeof cardVariants> & {
    // The only child becomes the card: a button, a form, a list. Classes go on
    // Card, not on the child: those are joined without resolving conflicts.
    asChild?: boolean;
  };

export function Card({
  className,
  padding,
  asChild = false,
  ...props
}: CardProps): React.ReactElement {
  const Comp = asChild ? Slot : 'div';
  return (
    <Comp className={cn(cardVariants({ padding }), className)} {...props} />
  );
}

// A title row above a line, for a card with padding="none".
export function CardHeader({
  className,
  ...props
}: React.ComponentProps<'div'>): React.ReactElement {
  return (
    <div
      className={cn(
        'flex items-center justify-between gap-3 border-b px-4 py-3',
        className
      )}
      {...props}
    />
  );
}

export function CardTitle({
  className,
  children,
  ...props
}: React.ComponentProps<'h2'>): React.ReactElement {
  return (
    <h2 className={cn('font-semibold', className)} {...props}>
      {children}
    </h2>
  );
}

// The body of a card with padding="none".
export function CardContent({
  className,
  asChild = false,
  ...props
}: React.ComponentProps<'div'> & { asChild?: boolean }): React.ReactElement {
  const Comp = asChild ? Slot : 'div';
  return <Comp className={cn('px-4', className)} {...props} />;
}
