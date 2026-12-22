import { forwardRef, useId, useState } from 'react';
import { Input, type InputProps } from '@/components/ui/input';
import { cn } from '@/lib/utils';
import { isDecimalDraft, parseDecimal } from '@/lib/decimal';

export interface DecimalInputProps extends Omit<
  InputProps,
  'type' | 'value' | 'onChange' | 'inputMode'
> {
  value: number | null;
  onValueChange: (value: number | null) => void;
  // Shown under an empty field, which is then marked invalid.
  missingMessage?: string;
  // Whether a minus can be typed. A negative `value` shows either way.
  allowNegative?: boolean;
  // Marks a filled field invalid, with this text under it.
  errorMessage?: string | undefined;
  // A note under a field that has no error.
  hint?: string | undefined;
}

// Never an exponent, which can't be typed or edited here.
const format = (value: number | null): string =>
  value === null
    ? ''
    : value.toLocaleString('en-US', {
        useGrouping: false,
        maximumFractionDigits: 20,
      });

// A number field that keeps the text as typed, so it can be emptied and
// hold `12.` or `12,5` mid-entry; a native number input reports both as
// `''` or `12`. Empty text is null, never 0.
export const DecimalInput = forwardRef<HTMLInputElement, DecimalInputProps>(
  (
    {
      value,
      onValueChange,
      missingMessage,
      allowNegative = false,
      errorMessage,
      hint,
      className,
      ...props
    },
    ref
  ) => {
    const [text, setText] = useState(() => format(value));
    const messageId = useId();
    // A value set from outside (a loaded bill, a cleared unit) replaces the
    // text; the user's own typing parses back to the same value and stays.
    // The second check ends the loop for a value that doesn't parse back.
    const shown = format(value);
    if (parseDecimal(text) !== value && text !== shown) setText(shown);
    const error =
      value === null ? (missingMessage ?? errorMessage) : errorMessage;
    const message = error ?? hint;

    return (
      <>
        <Input
          ref={ref}
          type="text"
          inputMode="decimal"
          autoComplete="off"
          className={cn('aria-[invalid=true]:border-destructive', className)}
          value={text}
          onChange={(e) => {
            const next = e.target.value;
            // A negative value already here can be erased key by key.
            const signed = allowNegative || text.startsWith('-');
            if (!isDecimalDraft(next, signed)) return;
            setText(next);
            onValueChange(parseDecimal(next));
          }}
          {...(error ? { 'aria-invalid': true } : {})}
          {...(message ? { 'aria-describedby': messageId } : {})}
          {...props}
        />
        {message && (
          <p
            id={messageId}
            className={cn(
              'mt-1 text-xs',
              error ? 'text-destructive' : 'text-warning'
            )}
          >
            {message}
          </p>
        )}
      </>
    );
  }
);
DecimalInput.displayName = 'DecimalInput';
