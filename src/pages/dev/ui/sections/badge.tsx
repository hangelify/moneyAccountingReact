import type { ReactElement } from 'react';
import { AlertTriangle } from 'lucide-react';
import { Badge } from '@/components/ui/badge';

export const id = 'badge';
export const title = 'Badge';
export const order = 110;

const VARIANTS = [
  'default',
  'secondary',
  'outline',
  'success',
  'warning',
  'info',
  'destructive',
] as const;

export function Section(): ReactElement {
  return (
    <div className="space-y-3">
      {VARIANTS.map((variant) => (
        <div key={variant} className="flex flex-wrap items-center gap-2">
          <Badge variant={variant}>{variant}</Badge>
          <Badge variant={variant} size="sm">
            sm
          </Badge>
          <Badge variant={variant}>
            <AlertTriangle className="h-3 w-3" aria-hidden />
            with icon
          </Badge>
        </div>
      ))}
    </div>
  );
}
