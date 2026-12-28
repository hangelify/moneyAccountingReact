import * as React from 'react';
import { cva, type VariantProps } from 'class-variance-authority';
import { cn } from '@/lib/utils';

const columnVariants = cva('flex flex-col', {
  variants: {
    width: {
      full: '',
      '2xl': 'mx-auto w-full max-w-2xl',
      md: 'mx-auto w-full max-w-md',
    },
    gap: { 4: 'gap-4', 6: 'gap-6' },
  },
  defaultVariants: { width: 'full', gap: 4 },
});

export type PageContainerProps = React.ComponentProps<'div'> &
  VariantProps<typeof columnVariants>;

// The page's outer spacing, with its blocks in a column. `className` goes on
// the outer element.
export function PageContainer({
  className,
  width = 'full',
  gap,
  children,
  ...props
}: PageContainerProps): React.ReactElement {
  const column = columnVariants({ width, gap });
  const narrow = width !== 'full';
  return (
    <div
      className={cn(
        'container mx-auto px-4 py-6 sm:py-8',
        !narrow && column,
        className
      )}
      {...props}
    >
      {narrow ? <div className={column}>{children}</div> : children}
    </div>
  );
}

export interface PageHeaderProps {
  title: React.ReactNode;
  // A link above the title.
  back?: React.ReactNode;
  // Buttons on the right; they wrap below the title on a narrow screen.
  actions?: React.ReactNode;
  // With it the title can take focus, e.g. after the focused item is deleted.
  titleRef?: React.Ref<HTMLHeadingElement>;
  // A subtitle.
  children?: React.ReactNode;
}

export function PageHeader({
  title,
  back,
  actions,
  titleRef,
  children,
}: PageHeaderProps): React.ReactElement {
  return (
    <div className="flex flex-wrap items-center justify-between gap-3">
      <div className="space-y-1">
        {back}
        <h1
          {...(titleRef && { ref: titleRef, tabIndex: -1 })}
          className={cn(
            'text-2xl font-bold sm:text-3xl',
            titleRef && 'outline-none'
          )}
        >
          {title}
        </h1>
        {children}
      </div>
      {actions}
    </div>
  );
}

const sectionSize = {
  lg: { Heading: 'h2', gap: 'gap-3', text: 'text-lg' },
  sm: { Heading: 'h3', gap: 'gap-2', text: 'text-sm' },
} as const;

export interface SectionProps extends Omit<
  React.ComponentProps<'section'>,
  'title'
> {
  title: React.ReactNode;
  // `lg` is an h2 on the page, `sm` an h3 inside a card or a drawer.
  size?: keyof typeof sectionSize;
  // The heading's id, when something else is labelled by it too.
  titleId?: string;
}

// A block named by its own heading.
export function Section({
  title,
  size = 'lg',
  titleId,
  className,
  children,
  ...props
}: SectionProps): React.ReactElement {
  const ownId = React.useId();
  const id = titleId ?? ownId;
  const { Heading, gap, text } = sectionSize[size];
  return (
    <section
      aria-labelledby={id}
      className={cn('flex flex-col', gap, className)}
      {...props}
    >
      <Heading id={id} className={cn(text, 'font-semibold')}>
        {title}
      </Heading>
      {children}
    </section>
  );
}
