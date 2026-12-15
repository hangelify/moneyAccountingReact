import { useState, type ReactElement } from 'react';
import { useTranslation } from 'react-i18next';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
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
  const [open, setOpen] = useState(false);

  return (
    <>
      <button type="button" onClick={() => setOpen(true)} className={className}>
        <img src={url} alt={t('failed.photoAlt')} className={imgClassName} />
      </button>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent>
          <DialogTitle className="sr-only">{t('failed.photoAlt')}</DialogTitle>
          <DialogDescription className="sr-only">
            {t('failed.photoAlt')}
          </DialogDescription>
          <img
            src={url}
            alt={t('failed.photoAlt')}
            className="max-h-[80vh] w-full object-contain"
          />
        </DialogContent>
      </Dialog>
    </>
  );
}
