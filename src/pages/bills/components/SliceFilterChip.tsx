import type { ReactElement } from 'react';
import { X } from 'lucide-react';

export interface SliceFilterChipProps {
  label: string;
  // The remove button's accessible name.
  removeLabel: string;
  onRemove: () => void;
}

/** The list slice set by a link from the limits report. */
export function SliceFilterChip({
  label,
  removeLabel,
  onRemove,
}: SliceFilterChipProps): ReactElement {
  return (
    <span className="inline-flex w-fit items-center gap-1 rounded-full border bg-card py-0.5 pl-3 pr-1 text-sm">
      {label}
      <button
        type="button"
        aria-label={removeLabel}
        onClick={onRemove}
        className="rounded-full p-1 text-muted-foreground outline-none hover:bg-accent focus-visible:ring-2 focus-visible:ring-ring"
      >
        <X className="h-3.5 w-3.5" aria-hidden />
      </button>
    </span>
  );
}
