import { forwardRef, type ButtonHTMLAttributes } from 'react';
import { ChevronsUpDown } from 'lucide-react';
import { cn } from '@/lib/utils';

/** The button that opens a picker with a search; goes in a `PopoverTrigger`. */
export const ComboboxTrigger = forwardRef<
  HTMLButtonElement,
  ButtonHTMLAttributes<HTMLButtonElement>
>(({ className, children, ...props }, ref) => (
  <button
    ref={ref}
    type="button"
    role="combobox"
    className={cn(
      'flex h-9 w-full items-center justify-between gap-2 rounded-md border border-input bg-transparent px-2 py-1 text-left text-sm disabled:cursor-not-allowed disabled:opacity-60 aria-[invalid=true]:border-destructive',
      className
    )}
    {...props}
  >
    {children}
    <ChevronsUpDown aria-hidden className="h-4 w-4 shrink-0 opacity-50" />
  </button>
));
ComboboxTrigger.displayName = 'ComboboxTrigger';
