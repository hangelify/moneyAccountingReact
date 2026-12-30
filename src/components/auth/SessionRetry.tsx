import { useEffect, useState, type ReactElement } from 'react';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ui/button';
import { PageContainer } from '@/components/ui/page';
import type { StartupRetry } from '@/contexts/useSessionStartup';

function secondsUntil(moment: number): number {
  return Math.max(0, Math.ceil((moment - Date.now()) / 1000));
}

function RetryCountdown({ retryAt }: { retryAt: number }): ReactElement {
  const { t } = useTranslation('auth');
  const [seconds, setSeconds] = useState(() => secondsUntil(retryAt));

  useEffect(() => {
    const id = setInterval(() => setSeconds(secondsUntil(retryAt)), 250);
    return () => clearInterval(id);
  }, [retryAt]);

  return <>{t('startup.retryIn', { seconds })}</>;
}

/** Shown instead of a page while the session can't be confirmed. */
export function SessionRetry({
  retryAt,
  retryNow,
}: StartupRetry): ReactElement {
  const { t } = useTranslation(['auth', 'common']);

  return (
    <PageContainer width="md" gap={6} className="py-8 text-center md:py-16">
      <div role="alert" className="space-y-2">
        <h1 className="text-2xl font-bold sm:text-3xl">{t('startup.title')}</h1>
        <p className="text-muted-foreground">{t('startup.description')}</p>
      </div>
      <p className="text-sm tabular-nums text-muted-foreground">
        {retryAt === null ? (
          t('startup.retrying')
        ) : (
          <RetryCountdown key={retryAt} retryAt={retryAt} />
        )}
      </p>
      <Button
        className="self-center"
        onClick={retryNow}
        disabled={retryAt === null}
      >
        {t('common:actions.retry')}
      </Button>
    </PageContainer>
  );
}
