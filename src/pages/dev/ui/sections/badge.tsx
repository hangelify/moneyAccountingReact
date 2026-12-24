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
      {(['default', 'sm'] as const).map((size) => (
        <div key={size} className="flex flex-wrap items-center gap-2">
          {VARIANTS.map((variant) => (
            <Badge key={variant} variant={variant} size={size}>
              {variant}
            </Badge>
          ))}
        </div>
      ))}
      <div className="flex flex-wrap items-center gap-2">
        {VARIANTS.map((variant) => (
          <Badge key={variant} variant={variant}>
            <AlertTriangle className="h-3 w-3" aria-hidden />
            {variant}
          </Badge>
        ))}
      </div>
    </div>
  );
}
