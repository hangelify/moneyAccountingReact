import type { ReactElement } from 'react';
import { useTranslation } from 'react-i18next';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';

/** The save got no reply: rows are locked until a retry gets one. */
export function ManualUnconfirmed({
  sending,
  onRetry,
}: {
  sending: boolean;
  onRetry: () => void;
}): ReactElement {
  const { t } = useTranslation('bills');
  return (
    <Alert
      variant="destructive"
      role="alert"
      actions={
        <Button type="button" size="sm" disabled={sending} onClick={onRetry}>
          {t('manual.unconfirmed.retry')}
        </Button>
      }
    >
      <AlertTitle>{t('manual.unconfirmed.title')}</AlertTitle>
      <AlertDescription>{t('manual.unconfirmed.description')}</AlertDescription>
    </Alert>
  );
}
