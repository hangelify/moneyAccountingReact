import type * as React from 'react';
import { cva, type VariantProps } from 'class-variance-authority';
import { cn } from '@/lib/utils';

const alertVariants = cva(
  'flex items-start gap-2 rounded-md border p-3 text-sm',
  {
    variants: {
      variant: {
        default: 'bg-muted text-foreground',
        info: 'border-info/40 bg-info/10 text-info',
        success: 'border-success/40 bg-success/10 text-success',
        warning: 'border-warning/40 bg-warning/10 text-warning',
        // text-destructive is below AA on its own tint (HAN-112)
        destructive: 'border-destructive/40 bg-destructive/10 text-foreground',
      },
    },
    defaultVariants: {
      variant: 'default',
    },
  }
);

export interface AlertProps
  extends
    React.HTMLAttributes<HTMLDivElement>,
    VariantProps<typeof alertVariants> {
  // Decorative: hidden from screen readers, sized here.
  icon?: React.ReactNode;
  // Buttons for the whole banner: on the right, below the text on a phone.
  actions?: React.ReactNode;
}

// A banner inside a page. It sets no `role`: the caller knows whether it is
// urgent (`alert`), a status, or neither.
export function Alert({
  className,
  variant,
  icon,
  actions,
  children,
  ...props
}: AlertProps): React.ReactElement {
  return (
    <div className={cn(alertVariants({ variant }), className)} {...props}>
      {icon ? (
        <span aria-hidden="true" className="mt-0.5 shrink-0 [&_svg]:size-4">
          {icon}
        </span>
      ) : null}
      <div className="flex min-w-0 flex-1 flex-col gap-2 sm:flex-row sm:items-center">
        <div className="min-w-0 flex-1 break-words">{children}</div>
        {actions ? (
          <div className="flex shrink-0 flex-wrap gap-2">{actions}</div>
        ) : null}
      </div>
    </div>
  );
}

export function AlertTitle({
  className,
  ...props
}: React.HTMLAttributes<HTMLParagraphElement>): React.ReactElement {
  return <p className={cn('font-medium', className)} {...props} />;
}

export function AlertDescription(
  props: React.HTMLAttributes<HTMLDivElement>
): React.ReactElement {
  return <div {...props} />;
}
