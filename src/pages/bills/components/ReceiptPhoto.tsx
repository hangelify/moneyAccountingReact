import type { ReactElement } from 'react';
import { useTranslation } from 'react-i18next';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog';

export interface ReceiptPhotoProps {
  url: string;
  className?: string;
  imgClassName?: string;
}

// A receipt photo that opens large on click.
export function ReceiptPhoto({
  url,
  className,
  imgClassName,
}: ReceiptPhotoProps): ReactElement {
  const { t } = useTranslation('bills');

  return (
    <Dialog>
      <DialogTrigger className={className}>
        <img src={url} alt={t('failed.photoAlt')} className={imgClassName} />
      </DialogTrigger>
      <DialogContent className="max-w-2xl">
        <DialogTitle className="sr-only">{t('failed.photoAlt')}</DialogTitle>
        <DialogDescription className="sr-only">
          {t('failed.photoAlt')}
        </DialogDescription>
        {/* As wide as the dialog, which scrolls: limited by height, a long
            receipt would be too small to read. */}
        <img src={url} alt={t('failed.photoAlt')} className="w-full" />
      </DialogContent>
    </Dialog>
  );
}
