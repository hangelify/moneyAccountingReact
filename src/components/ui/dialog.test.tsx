import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from '@/components/ui/dialog';

function renderDialog(hideCloseButton = false): void {
  render(
    <Dialog open>
      <DialogContent className="max-w-4xl" hideCloseButton={hideCloseButton}>
        <DialogTitle>Title</DialogTitle>
        <DialogDescription>Text</DialogDescription>
      </DialogContent>
    </Dialog>
  );
}

const scrollArea = (): HTMLElement | null =>
  screen.getByText('Title').parentElement;

describe('DialogContent', () => {
  it('keeps the dialog within the screen and takes the caller class', () => {
    renderDialog();
    const dialog = screen.getByRole('dialog');
    expect(dialog).toHaveClass('relative', 'max-h-full', 'max-w-4xl');
    expect(dialog).not.toHaveClass('max-w-lg');
  });

  it('scrolls its content, in a column that long text cannot widen', () => {
    renderDialog();
    expect(scrollArea()).toHaveClass(
      'min-h-0',
      'overflow-y-auto',
      'grid-cols-1'
    );
  });

  // An overlay over the dialog (a photo being sent) must not scroll away.
  it('positions absolute children against the dialog, not the scroll area', () => {
    renderDialog();
    expect(scrollArea()).not.toHaveClass('relative');
    expect(scrollArea()?.parentElement).toBe(screen.getByRole('dialog'));
  });

  it('keeps the close button out of the scroll area', () => {
    renderDialog();
    const close = screen.getByRole('button', { name: 'Close' });
    expect(screen.getByRole('dialog')).toContainElement(close);
    expect(scrollArea()).not.toContainElement(close);
  });

  it('hides the close button when asked', () => {
    renderDialog(true);
    expect(screen.queryByRole('button', { name: 'Close' })).toBeNull();
  });
});
