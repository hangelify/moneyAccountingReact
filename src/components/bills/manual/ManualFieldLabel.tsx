import type { ReactElement, ReactNode } from 'react';

/** A field's name over it, in a card. */
export function FieldLabel({
  htmlFor,
  children,
}: {
  htmlFor: string;
  children: ReactNode;
}): ReactElement {
  return (
    <label
      htmlFor={htmlFor}
      className="mb-1 block text-xs font-medium text-muted-foreground"
    >
      {children}
    </label>
  );
}
