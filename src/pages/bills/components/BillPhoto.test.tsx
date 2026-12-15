import { describe, it, expect } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { BillPhoto } from './BillPhoto';

const photo = (): HTMLElement => screen.getByAltText('Receipt photo');

describe('BillPhoto', () => {
  it('opens the photo large and closes it', async () => {
    render(<BillPhoto url="blob:receipt" />);
    await userEvent.click(
      screen.getByRole('button', { name: 'Receipt photo' })
    );
    expect(
      within(screen.getByRole('dialog')).getByAltText('Receipt photo')
    ).toHaveAttribute('src', 'blob:receipt');
    await userEvent.keyboard('{Escape}');
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  // A height limit would make a long receipt smaller than at the side.
  it('enlarges to the full width and lets a long receipt scroll', async () => {
    render(<BillPhoto url="blob:receipt" side />);
    await userEvent.click(
      screen.getByRole('button', { name: 'Receipt photo' })
    );
    const dialog = screen.getByRole('dialog');
    expect(dialog).toHaveClass('max-w-2xl');
    const large = within(dialog).getByAltText('Receipt photo');
    expect(large).toHaveClass('w-full');
    expect(large.className).not.toContain('max-h-');
  });

  it('gives the focus back to the photo when it closes', async () => {
    render(<BillPhoto url="blob:receipt" />);
    const button = screen.getByRole('button', { name: 'Receipt photo' });
    await userEvent.click(button);
    await userEvent.keyboard('{Escape}');
    expect(button).toHaveFocus();
  });

  it('hides and shows the photo', async () => {
    render(<BillPhoto url="blob:receipt" collapsible />);
    expect(photo()).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Hide photo' }));
    expect(screen.queryByAltText('Receipt photo')).toBeNull();
    const show = screen.getByRole('button', { name: 'Show photo' });
    expect(show).toHaveAttribute('aria-expanded', 'false');
    await userEvent.click(show);
    expect(photo()).toBeInTheDocument();
  });

  it('starts hidden with defaultShown={false}', () => {
    render(<BillPhoto url="blob:receipt" collapsible defaultShown={false} />);
    expect(screen.getByRole('button', { name: 'Show photo' })).toBeVisible();
    expect(screen.queryByAltText('Receipt photo')).toBeNull();
  });

  it('always shows the photo when it is not collapsible', () => {
    render(<BillPhoto url="blob:receipt" defaultShown={false} />);
    expect(photo()).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /hide|show/i })).toBeNull();
  });

  it('stays under the app header at the side', () => {
    const { container } = render(<BillPhoto url="blob:receipt" side />);
    expect(container.firstChild).toHaveClass(
      'sticky',
      'top-[4.5rem]',
      'self-start'
    );
    expect(photo()).toHaveClass('max-h-[calc(100vh-5.5rem)]');
  });

  it('is low and not sticky above the form', () => {
    const { container } = render(<BillPhoto url="blob:receipt" />);
    expect(container.firstChild).not.toHaveClass('sticky');
    expect(photo()).toHaveClass('max-h-64');
  });
});
