import type { ReactElement } from 'react';
import {
  AlertTriangle,
  CircleCheck,
  CircleX,
  Copy,
  Info,
  type LucideIcon,
} from 'lucide-react';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';

export const id = 'alert';
export const title = 'Alert';
export const order = 120;

const VARIANTS = [
  { variant: 'default', Icon: Copy },
  { variant: 'info', Icon: Info },
  { variant: 'success', Icon: CircleCheck },
  { variant: 'warning', Icon: AlertTriangle },
  { variant: 'destructive', Icon: CircleX },
] as const satisfies readonly { variant: string; Icon: LucideIcon }[];

export function Section(): ReactElement {
  return (
    <div className="space-y-3">
      {VARIANTS.map(({ variant, Icon }) => (
        <Alert key={variant} variant={variant} icon={<Icon />}>
          <AlertTitle>Title: {variant}</AlertTitle>
          <AlertDescription>
            What happened and what to do next.
          </AlertDescription>
        </Alert>
      ))}
      <Alert
        variant="destructive"
        actions={
          <Button type="button" size="sm" variant="outline">
            Retry
          </Button>
        }
      >
        With actions: they go below the text on a phone.
      </Alert>
      <Alert>Text only.</Alert>
    </div>
  );
}
