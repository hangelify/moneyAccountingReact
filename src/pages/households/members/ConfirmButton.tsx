import { useState, type ReactElement } from 'react';
import { ConfirmDialog } from '@/components/common/ConfirmDialog';
import { Button } from '@/components/ui/button';

/** A small outline button that asks before it acts; the dialog closes once `onConfirm` settles. */
export function ConfirmButton({
  label,
  ariaLabel,
  title,
  description,
  confirmLabel,
  onConfirm,
  onCloseAutoFocus,
}: {
  label: string;
  ariaLabel?: string;
  title: string;
  description?: string;
  confirmLabel: string;
  onConfirm: () => Promise<void>;
  onCloseAutoFocus?: (event: Event) => void;
}): ReactElement {
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button
        type="button"
        variant="outline"
        size="sm"
        aria-label={ariaLabel}
        onClick={() => setOpen(true)}
      >
        {label}
      </Button>
      <ConfirmDialog
        open={open}
        onOpenChange={setOpen}
        title={title}
        {...(description === undefined ? {} : { description })}
        confirmLabel={confirmLabel}
        variant="destructive"
        onConfirm={async () => {
          await onConfirm();
          setOpen(false);
        }}
        {...(onCloseAutoFocus ? { onCloseAutoFocus } : {})}
      />
    </>
  );
}
