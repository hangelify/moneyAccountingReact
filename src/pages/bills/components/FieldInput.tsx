import { useId, type ReactElement } from 'react';
import { OverflowTooltip } from '@/components/common/OverflowTooltip';
import { Input, type InputProps } from '@/components/ui/input';
import { cn } from '@/lib/utils';

interface FieldInputProps extends InputProps {
  errorMessage?: string | undefined;
  // Shown in a tooltip while the input is too narrow for it.
  overflowText?: string;
}

/** A text input with its error under it. */
export function FieldInput({
  errorMessage,
  overflowText,
  className,
  ...props
}: FieldInputProps): ReactElement {
  const errorId = useId();
  const input = (
    <Input
      {...props}
      className={cn('aria-[invalid=true]:border-destructive', className)}
      {...(errorMessage
        ? { 'aria-invalid': true, 'aria-describedby': errorId }
        : {})}
    />
  );
  return (
    <>
      {overflowText === undefined ? (
        input
      ) : (
        <OverflowTooltip text={overflowText}>{input}</OverflowTooltip>
      )}
      {errorMessage && (
        <p id={errorId} className="mt-1 text-xs text-destructive">
          {errorMessage}
        </p>
      )}
    </>
  );
}
