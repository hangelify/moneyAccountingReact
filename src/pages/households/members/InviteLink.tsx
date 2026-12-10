import { useRef, type ReactElement } from 'react';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { toast } from '@/components/ui/use-toast';

/** The invite link, shown once after it is created, with a Copy button. */
export function InviteLink({
  url,
  email,
  expiresAt,
}: {
  url: string;
  email: string;
  expiresAt: string;
}): ReactElement {
  const { t, i18n } = useTranslation('households');
  const field = useRef<HTMLInputElement>(null);

  const selectForManualCopy = (): void => {
    field.current?.focus();
    field.current?.select();
    toast({ title: t('invites.copyManually') });
  };

  const copy = async (): Promise<void> => {
    // Absent outside a secure context (plain http), despite the DOM typings.
    const clipboard = navigator.clipboard as Clipboard | undefined;
    if (!clipboard) {
      selectForManualCopy();
      return;
    }
    try {
      await clipboard.writeText(url);
      toast({ variant: 'success', title: t('invites.copied') });
    } catch {
      selectForManualCopy();
    }
  };

  return (
    <div className="space-y-1 rounded-md border bg-muted/40 p-3">
      <div className="flex gap-2">
        <Input
          ref={field}
          readOnly
          value={url}
          aria-label={t('invites.link')}
          onFocus={(e) => e.currentTarget.select()}
        />
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={() => void copy()}
        >
          {t('invites.copy')}
        </Button>
      </div>
      <p className="text-xs text-muted-foreground">
        {t('invites.linkHint', {
          email,
          date: new Date(expiresAt).toLocaleDateString(i18n.language),
        })}
      </p>
    </div>
  );
}
