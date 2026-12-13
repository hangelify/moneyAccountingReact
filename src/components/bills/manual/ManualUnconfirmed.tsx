import type { ReactElement } from 'react';
import { useTranslation } from 'react-i18next';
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
    <div
      role="alert"
      className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-destructive/50 bg-destructive/10 p-3 text-sm"
    >
      <div>
        <p className="font-medium">{t('manual.unconfirmed.title')}</p>
        <p className="text-muted-foreground">
          {t('manual.unconfirmed.description')}
        </p>
      </div>
      <Button type="button" size="sm" disabled={sending} onClick={onRetry}>
        {t('manual.unconfirmed.retry')}
      </Button>
    </div>
  );
}
