import type { ReactElement } from 'react';
import { cn } from '@/lib/utils';

/** Bar colour per limit level. */
const FILL = {
  ok: 'bg-success',
  warning: 'bg-warning',
  over: 'bg-destructive-text',
} as const;

interface LimitBarProps {
  name: string;
  level: keyof typeof FILL;
  fill: number;
  now: number | undefined;
  valueText: string;
}

export function LimitBar({
  name,
  level,
  fill,
  now,
  valueText,
}: LimitBarProps): ReactElement {
  return (
    <div
      role="progressbar"
      aria-label={name}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={now}
      aria-valuetext={valueText}
      className="h-2 w-full overflow-hidden rounded-full bg-muted"
    >
      <div
        className={cn('h-full rounded-full', FILL[level])}
        style={{ width: `${String(fill)}%` }}
      />
    </div>
  );
}
