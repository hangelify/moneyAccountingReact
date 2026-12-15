import { useState, type ReactElement } from 'react';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import { ReceiptPhoto } from './ReceiptPhoto';

export interface BillPhotoProps {
  url: string;
  // Beside the form: stays in view under the app header while it scrolls.
  side?: boolean;
  // With a Hide/Show button; without it the photo is always shown.
  collapsible?: boolean;
  defaultShown?: boolean;
}

// The photo a draft is checked against.
export function BillPhoto({
  url,
  side = false,
  collapsible = false,
  defaultShown = true,
}: BillPhotoProps): ReactElement {
  const { t } = useTranslation('bills');
  const [shown, setShown] = useState(defaultShown);

  return (
    <div
      className={cn(
        'flex flex-col gap-3',
        side && 'sticky top-[4.5rem] order-last self-start'
      )}
    >
      {collapsible && (
        <Button
          variant="outline"
          size="sm"
          className="self-start"
          aria-expanded={shown}
          onClick={() => setShown((s) => !s)}
        >
          {shown ? t('failed.hidePhoto') : t('failed.showPhoto')}
        </Button>
      )}
      {(shown || !collapsible) && (
        <ReceiptPhoto
          url={url}
          className="w-full"
          imgClassName={cn(
            'w-full object-contain',
            side ? 'max-h-[calc(100vh-5.5rem)]' : 'max-h-64'
          )}
        />
      )}
    </div>
  );
}
