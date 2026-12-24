import type { ReactElement } from 'react';
import { Alert } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';

export interface RefetchErrorAlertProps {
  text: string;
  retryLabel: string;
  onRetry: () => void;
}

/** A refetch failed: shown above the data that is still on screen. */
export function RefetchErrorAlert({
  text,
  retryLabel,
  onRetry,
}: RefetchErrorAlertProps): ReactElement {
  return (
    <Alert
      variant="destructive"
      actions={
        <Button type="button" size="sm" variant="outline" onClick={onRetry}>
          {retryLabel}
        </Button>
      }
    >
      {text}
    </Alert>
  );
}
