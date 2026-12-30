import { describe, it, expect, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import { BillPhotoDropzone } from './BillPhotoDropzone';

function renderEmpty(multiple: boolean): ReturnType<typeof vi.fn> {
  const onAdd = vi.fn();
  render(
    <BillPhotoDropzone
      photos={[]}
      multiple={multiple}
      clientError={null}
      onAdd={onAdd}
      onRemove={vi.fn()}
    />
  );
  return onAdd;
}

describe('BillPhotoDropzone', () => {
  it('several-photo mode shows the 20-photo constraints', () => {
    renderEmpty(true);
    expect(
      screen.getByText('Up to 20 photos · JPEG, PNG or WebP')
    ).toBeInTheDocument();
  });

  it('single-photo mode shows the single-photo constraints', () => {
    renderEmpty(false);
    expect(
      screen.getByText('JPEG, PNG or WebP, up to 10 MB')
    ).toBeInTheDocument();
    expect(screen.queryByText(/up to 20 photos/i)).toBeNull();
  });

  it('adds photos dropped on the empty area', () => {
    const a = new File(['a'], 'a.jpg', { type: 'image/jpeg' });
    const b = new File(['b'], 'b.jpg', { type: 'image/jpeg' });
    const onAdd = renderEmpty(true);
    fireEvent.drop(screen.getByRole('button'), {
      dataTransfer: { files: [a, b] },
    });
    expect(onAdd).toHaveBeenCalledExactlyOnceWith([a, b]);
  });

  it('adds one dropped photo in single-photo mode', () => {
    const a = new File(['a'], 'a.jpg', { type: 'image/jpeg' });
    const b = new File(['b'], 'b.jpg', { type: 'image/jpeg' });
    const onAdd = renderEmpty(false);
    fireEvent.drop(screen.getByRole('button'), {
      dataTransfer: { files: [a, b] },
    });
    expect(onAdd).toHaveBeenCalledExactlyOnceWith([a]);
  });
});
