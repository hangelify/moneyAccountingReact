import type { ReactElement } from 'react';

/** Placeholder rows while the report loads. */
export function ReportSkeleton(): ReactElement {
  return (
    <div className="flex animate-pulse flex-col gap-5" aria-busy="true">
      {[0, 1, 2].map((i) => (
        <div key={i} className="space-y-2">
          <div className="h-4 w-1/3 rounded bg-muted" />
          <div className="h-2 w-full rounded-full bg-muted" />
        </div>
      ))}
    </div>
  );
}
